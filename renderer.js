/**
 * js/renderer.js
 * Cartoon-style HTML5 Canvas renderer for G0133: River Journey.
 */
(function (global) {
  "use strict";

  class RiverRenderer {
    constructor() {
      this.viewWidth = 960;
      this.viewHeight = 620;
    }

    /**
     * Computes responsive camera viewport dimensions in world units while
     * keeping the full river playable area comfortably framed on desktop & mobile.
     */
    computeViewport(canvasCssWidth, canvasCssHeight) {
      const aspect = canvasCssWidth / Math.max(1, canvasCssHeight);
      if (aspect >= 1.15) {
        // Landscape / Desktop
        this.viewHeight = 640;
        this.viewWidth = Math.min(1100, Math.max(780, Math.round(this.viewHeight * aspect)));
      } else {
        // Portrait / Narrow Mobile: show full river width (~760) and tall lookahead!
        this.viewWidth = 760;
        this.viewHeight = Math.min(1260, Math.max(760, Math.round(this.viewWidth / aspect)));
      }
      return { width: this.viewWidth, height: this.viewHeight };
    }

    render(ctx, state, canvasCssWidth, canvasCssHeight) {
      const { level, camera, boat, time } = state;
      if (!level) return;

      const vp = this.computeViewport(canvasCssWidth, canvasCssHeight);
      const scale = Math.min(canvasCssWidth / vp.width, canvasCssHeight / vp.height);
      const offsetX = (canvasCssWidth - vp.width * scale) * 0.5;
      const offsetY = (canvasCssHeight - vp.height * scale) * 0.5;

      ctx.save();
      ctx.fillStyle = level.theme.bankOuter;
      ctx.fillRect(0, 0, canvasCssWidth, canvasCssHeight);

      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      // Clip to virtual viewport
      ctx.beginPath();
      ctx.rect(0, 0, vp.width, vp.height);
      ctx.clip();

      ctx.save();
      ctx.translate(-camera.x, -camera.y);

      const camTop = camera.y - 120;
      const camBottom = camera.y + vp.height + 120;

      // 1. Water background
      this.drawWater(ctx, level, camTop, camBottom, time);

      // 2. Current zones (underwater flow chevrons)
      this.drawCurrentZones(ctx, level.currents, camTop, camBottom, time);

      // 3. Whirlpools
      this.drawWhirlpools(ctx, level.whirlpools, camTop, camBottom, time);

      // 4. Riverbanks (sand + inner grass + outer grass + shoreline props)
      this.drawRiverBanks(ctx, level, camTop, camBottom, time);

      // 5. Islands
      this.drawIslands(ctx, level, camTop, camBottom, time);

      // 6. Lilypads
      this.drawLilypads(ctx, level.lilypads, camTop, camBottom, time);

      // 7. Destination Dock
      this.drawDock(ctx, state, time);

      // 8. Collectibles (Coins, Treasures, Beacons)
      this.drawCoins(ctx, state.coins, camTop, camBottom, time);
      this.drawTreasures(ctx, state.treasures, camTop, camBottom, time);
      this.drawBeacons(ctx, state.beacons, camTop, camBottom, time);

      // 9. Obstacles (Rocks & Moving Logs)
      this.drawRocks(ctx, level.rocks, camTop, camBottom);
      this.drawLogs(ctx, state.logs, camTop, camBottom);

      // 10. Boat wake & Boat
      this.drawParticles(ctx, state.wakeParticles);
      this.drawBoat(ctx, boat, time);

      // 11. Secret Vine Curtains (drawn over boat/channel entrance so you sail through!)
      this.drawSecretCurtains(ctx, state.secrets, camTop, camBottom, time);

      // 12. Foreground particles & floating score popups
      this.drawParticles(ctx, state.fxParticles);
      this.drawPopups(ctx, state.popups);

      ctx.restore();

      // 13. Screen-space objective guidance arrows (if beacons/crown are off-screen)
      this.drawObjectiveArrows(ctx, state, vp);

      ctx.restore();
    }

    drawWater(ctx, level, camTop, camBottom, time) {
      const grad = ctx.createLinearGradient(0, camTop, 0, camBottom);
      grad.addColorStop(0, level.theme.waterTop);
      grad.addColorStop(1, level.theme.waterBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, camTop, level.worldWidth, camBottom - camTop);

      // Animated water ripple lines flowing downstream (+y)
      ctx.strokeStyle = level.theme.foam;
      ctx.lineCap = "round";
      const speed = Math.max(35, level.baseCurrent * 1.15);
      const spacing = 95;
      const startRow = Math.floor(camTop / spacing) - 1;
      const endRow = Math.ceil(camBottom / spacing) + 1;

      for (let row = startRow; row <= endRow; row++) {
        for (let col = 0; col < 5; col++) {
          const seed = row * 31 + col * 17;
          const x = 140 + ((Math.abs(Math.sin(seed)) * 720) % 720);
          const yOffset = (time * speed + (col * 43 + row * 19)) % spacing;
          const y = row * spacing + yOffset;
          const len = 18 + (Math.abs(Math.cos(seed)) * 22);
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + Math.sin(time * 2 + col) * 4, y + len * 0.5, x, y + len);
          ctx.stroke();
        }
      }
    }

    drawCurrentZones(ctx, currents, camTop, camBottom, time) {
      for (const c of currents) {
        if (c.y + c.h < camTop || c.y > camBottom) continue;

        ctx.save();
        ctx.fillStyle = "rgba(130, 235, 255, 0.16)";
        this.roundRect(ctx, c.x, c.y, c.w, c.h, 24);
        ctx.fill();

        ctx.strokeStyle = "rgba(215, 250, 255, 0.45)";
        ctx.lineWidth = 3;
        const angle = Math.atan2(c.vy, c.vx);
        const cols = Math.max(2, Math.floor(c.w / 75));
        const rows = Math.max(2, Math.floor(c.h / 75));

        for (let r = 0; r < rows; r++) {
          for (let col = 0; col < cols; col++) {
            const cellX = c.x + (col + 0.5) * (c.w / cols);
            const flow = ((time * 90 + r * 40) % c.h);
            const cellY = c.y + ((r * (c.h / rows) + flow) % c.h);

            ctx.save();
            ctx.translate(cellX, cellY);
            ctx.rotate(angle);
            ctx.beginPath();
            ctx.moveTo(-10, -8);
            ctx.lineTo(4, 0);
            ctx.lineTo(-10, 8);
            ctx.stroke();
            ctx.restore();
          }
        }
        ctx.restore();
      }
    }

    drawWhirlpools(ctx, whirlpools, camTop, camBottom, time) {
      for (const wp of whirlpools) {
        if (wp.y + wp.outerR < camTop || wp.y - wp.outerR > camBottom) continue;

        ctx.save();
        ctx.translate(wp.x, wp.y);

        // Outer pull warning ring
        const grad = ctx.createRadialGradient(0, 0, wp.coreR * 0.3, 0, 0, wp.outerR);
        grad.addColorStop(0, "rgba(7, 30, 52, 0.88)");
        grad.addColorStop(0.35, "rgba(16, 75, 118, 0.58)");
        grad.addColorStop(1, "rgba(46, 167, 217, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, wp.outerR, 0, Math.PI * 2);
        ctx.fill();

        // Rotating spiral arms
        ctx.rotate(time * 2.6 * wp.spin);
        ctx.strokeStyle = "rgba(225, 248, 255, 0.65)";
        ctx.lineCap = "round";
        for (let arm = 0; arm < 4; arm++) {
          ctx.save();
          ctx.rotate((arm * Math.PI) / 2);
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let t = 0.25; t <= 1; t += 0.08) {
            const rad = wp.coreR * 0.5 + t * (wp.outerR * 0.8);
            const ang = t * 2.2 * wp.spin;
            const px = Math.cos(ang) * rad;
            const py = Math.sin(ang) * rad;
            if (t === 0.25) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.restore();
        }

        // Danger core eye
        ctx.fillStyle = "#062138";
        ctx.beginPath();
        ctx.arc(0, 0, wp.coreR * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#8ce7ff";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.restore();
      }
    }

    drawRiverBanks(ctx, level, camTop, camBottom, time) {
      const step = 28;
      const yStart = Math.max(0, Math.floor(camTop / step) * step - step);
      const yEnd = Math.min(level.height, Math.ceil(camBottom / step) * step + step);
      const pts = [];

      for (let y = yStart; y <= yEnd; y += step) {
        const b = global.RiverLevels.getRiverBoundsAt(level, y);
        pts.push({ y, left: b.left, right: b.right });
      }
      if (pts.length < 2) return;

      // Left Bank: Sand rim -> Inner Grass -> Outer Grass
      this.drawBankPolygon(ctx, pts, "left", 0, level.theme.sand, 16);
      this.drawBankPolygon(ctx, pts, "left", 0, level.theme.bankInner, 0);
      this.drawBankPolygon(ctx, pts, "left", -26, level.theme.bankOuter, 0);

      // Right Bank
      this.drawBankPolygon(ctx, pts, "right", 0, level.theme.sand, 16);
      this.drawBankPolygon(ctx, pts, "right", 0, level.theme.bankInner, 0);
      this.drawBankPolygon(ctx, pts, "right", 26, level.theme.bankOuter, 0);

      // Bank shoreline trees/bushes deterministic along y
      const treeSpacing = 140;
      const tStart = Math.max(80, Math.floor(yStart / treeSpacing) * treeSpacing);
      const tEnd = Math.min(level.height - 80, yEnd);
      for (let ty = tStart; ty <= tEnd; ty += treeSpacing) {
        const b = global.RiverLevels.getRiverBoundsAt(level, ty);
        const sway = Math.sin(time * 1.6 + ty * 0.02) * 2.5;
        // Left tree/bush
        const lx = b.left - 58 - ((ty * 13) % 35);
        this.drawTree(ctx, lx + sway, ty, 24 + ((ty * 7) % 10), level.id);
        // Right tree/bush
        const rx = b.right + 58 + ((ty * 17) % 35);
        this.drawTree(ctx, rx + sway, ty + 35, 24 + ((ty * 11) % 10), level.id);
      }
    }

    drawBankPolygon(ctx, pts, side, xShift, color, expandWater) {
      ctx.fillStyle = color;
      ctx.beginPath();
      if (side === "left") {
        ctx.moveTo(-200, pts[0].y);
        for (const p of pts) {
          ctx.lineTo(p.left + xShift + expandWater, p.y);
        }
        ctx.lineTo(-200, pts[pts.length - 1].y);
      } else {
        ctx.moveTo(1200, pts[0].y);
        for (const p of pts) {
          ctx.lineTo(p.right + xShift - expandWater, p.y);
        }
        ctx.lineTo(1200, pts[pts.length - 1].y);
      }
      ctx.closePath();
      ctx.fill();
    }

    drawTree(ctx, x, y, r, levelId) {
      ctx.save();
      // Shadow
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.beginPath();
      ctx.ellipse(x + 5, y + 7, r, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();

      // Foliage palette varies slightly by level
      const mainColor = levelId === 4 ? "#4e6b48" : levelId === 5 ? "#b55b2a" : "#2f8f46";
      const hiColor = levelId === 4 ? "#6f9264" : levelId === 5 ? "#e0873c" : "#56bd62";

      ctx.fillStyle = mainColor;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hiColor;
      ctx.beginPath();
      ctx.arc(x - r * 0.24, y - r * 0.24, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawIslands(ctx, level, camTop, camBottom, time) {
      for (const isl of level.islands) {
        if (isl.y + isl.ry < camTop || isl.y - isl.ry > camBottom) continue;

        ctx.save();
        // Shallow water foam rim
        ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(isl.x, isl.y, isl.rx + 8, isl.ry + 8, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Sand bank
        ctx.fillStyle = level.theme.sand;
        ctx.beginPath();
        ctx.ellipse(isl.x, isl.y, isl.rx, isl.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Grass core
        ctx.fillStyle = level.theme.bankInner;
        ctx.beginPath();
        ctx.ellipse(isl.x, isl.y, isl.rx * 0.8, isl.ry * 0.84, 0, 0, Math.PI * 2);
        ctx.fill();

        // Decorative island trees
        const sway = Math.sin(time * 2 + isl.y) * 2;
        this.drawTree(ctx, isl.x + sway, isl.y - isl.ry * 0.32, 22, level.id);
        this.drawTree(ctx, isl.x - 10 + sway, isl.y + isl.ry * 0.28, 19, level.id);
        ctx.restore();
      }
    }

    drawLilypads(ctx, pads, camTop, camBottom, time) {
      for (const p of pads) {
        if (p.y + p.r < camTop || p.y - p.r > camBottom) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.sin(time + p.x) * 0.12);
        ctx.fillStyle = "#3ca84f";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, p.r, 0.25, Math.PI * 2 - 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#226b31";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Little flower
        ctx.fillStyle = "#ff9cc2";
        ctx.beginPath();
        ctx.arc(-p.r * 0.25, -p.r * 0.15, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawDock(ctx, state, time) {
      const d = state.level.dock;
      const unlocked = state.dockUnlocked;

      ctx.save();
      ctx.translate(d.x, d.y);

      // Glow if unlocked
      if (unlocked) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 4);
        ctx.fillStyle = `rgba(92, 245, 148, ${0.2 + pulse * 0.2})`;
        this.roundRect(ctx, -d.w * 0.6, -d.h * 0.65, d.w * 1.2, d.h * 1.3, 18);
        ctx.fill();
      }

      // Wooden pier planks
      ctx.fillStyle = "#8c5426";
      ctx.strokeStyle = "#47260d";
      ctx.lineWidth = 3;
      this.roundRect(ctx, -d.w / 2, -d.h / 2, d.w, d.h, 8);
      ctx.fill();
      ctx.stroke();

      // Plank seams
      ctx.strokeStyle = "#5c3313";
      ctx.lineWidth = 2;
      for (let px = -d.w / 2 + 18; px < d.w / 2; px += 18) {
        ctx.beginPath();
        ctx.moveTo(px, -d.h / 2 + 3);
        ctx.lineTo(px, d.h / 2 - 3);
        ctx.stroke();
      }

      // Mooring posts
      const corners = [
        [-d.w / 2 + 6, -d.h / 2 + 6],
        [d.w / 2 - 6, -d.h / 2 + 6],
        [-d.w / 2 + 6, d.h / 2 - 6],
        [d.w / 2 - 6, d.h / 2 - 6]
      ];
      for (const [cx, cy] of corners) {
        ctx.fillStyle = "#d9a062";
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#47260d";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Harbor Banner Label
      ctx.fillStyle = unlocked ? "#1d8a4b" : "#9c332b";
      this.roundRect(ctx, -64, -15, 128, 30, 8);
      ctx.fill();
      ctx.strokeStyle = "#fff6e0";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(unlocked ? "🏁 HARBOR DOCK" : "🔒 LOCKED DOCK", 0, 1);

      ctx.restore();
    }

    drawCoins(ctx, coins, camTop, camBottom, time) {
      for (const c of coins) {
        if (c.collected) continue;
        if (c.y + 20 < camTop || c.y - 20 > camBottom) continue;

        const spinScale = Math.max(0.25, Math.abs(Math.cos(time * 4 + c.x * 0.05)));
        const bob = Math.sin(time * 3.5 + c.y * 0.03) * 3;

        ctx.save();
        ctx.translate(c.x, c.y + bob);

        // Soft glow
        ctx.fillStyle = "rgba(255, 215, 64, 0.24)";
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fill();

        ctx.scale(spinScale, 1);
        ctx.fillStyle = "#ffca28";
        ctx.strokeStyle = "#9c6200";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fff4a8";
        ctx.beginPath();
        ctx.arc(-3, -3, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawTreasures(ctx, treasures, camTop, camBottom, time) {
      for (const t of treasures) {
        if (t.collected) continue;
        if (t.y + 30 < camTop || t.y - 30 > camBottom) continue;

        const pulse = 1 + Math.sin(time * 4 + t.x) * 0.06;
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.scale(pulse, pulse);

        // Halo
        ctx.fillStyle = t.isCrown ? "rgba(255, 230, 80, 0.35)" : "rgba(255, 200, 60, 0.28)";
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();

        if (t.isCrown) {
          // Golden River Crown (Final Treasure!)
          ctx.fillStyle = "#ffd538";
          ctx.strokeStyle = "#7a4400";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-16, 10);
          ctx.lineTo(-18, -10);
          ctx.lineTo(-7, 0);
          ctx.lineTo(0, -16);
          ctx.lineTo(7, 0);
          ctx.lineTo(18, -10);
          ctx.lineTo(16, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Crown jewels
          ctx.fillStyle = "#e63946";
          ctx.beginPath();
          ctx.arc(0, 2, 3.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Treasure Chest
          ctx.fillStyle = "#8a4b1e";
          ctx.strokeStyle = "#3b1c07";
          ctx.lineWidth = 2.5;
          this.roundRect(ctx, -17, -12, 34, 24, 5);
          ctx.fill();
          ctx.stroke();

          // Gold trim & lock
          ctx.fillStyle = "#ffd13b";
          ctx.fillRect(-17, -2, 34, 5);
          this.roundRect(ctx, -4, -4, 8, 10, 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawBeacons(ctx, beacons, camTop, camBottom, time) {
      for (const b of beacons) {
        if (b.collected) continue;
        if (b.y + 30 < camTop || b.y - 30 > camBottom) continue;

        const ring = 18 + Math.sin(time * 5) * 4;
        ctx.save();
        ctx.translate(b.x, b.y);

        // Pulsing beacon wave
        ctx.strokeStyle = "rgba(72, 255, 195, 0.7)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, ring, 0, Math.PI * 2);
        ctx.stroke();

        // Floating buoy body
        ctx.fillStyle = "#ff5c4d";
        ctx.strokeStyle = "#4a1712";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glowing green core
        ctx.fillStyle = "#5effb8";
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    drawRocks(ctx, rocks, camTop, camBottom) {
      for (const r of rocks) {
        if (r.y + r.r < camTop || r.y - r.r > camBottom) continue;

        ctx.save();
        ctx.translate(r.x, r.y);

        // Water foam ring around base
        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 2, r.r + 3, 0, Math.PI * 2);
        ctx.stroke();

        // Main boulder
        ctx.fillStyle = "#6e7b85";
        ctx.strokeStyle = "#364047";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, r.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Highlight facet
        ctx.fillStyle = "#95a3ad";
        ctx.beginPath();
        ctx.arc(-r.r * 0.26, -r.r * 0.25, r.r * 0.48, 0, Math.PI * 2);
        ctx.fill();

        // Moss patch
        ctx.fillStyle = "#4f9d4c";
        ctx.beginPath();
        ctx.ellipse(r.r * 0.22, -r.r * 0.2, r.r * 0.34, r.r * 0.22, 0.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    drawLogs(ctx, logs, camTop, camBottom) {
      for (const log of logs) {
        if (log.y + log.len < camTop || log.y - log.len > camBottom) continue;

        ctx.save();
        ctx.translate(log.x, log.y);
        ctx.rotate(log.angle || 0);

        const hw = log.len / 2;
        const hh = log.thick / 2;

        // Water ripple around log
        ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
        ctx.lineWidth = 3;
        this.roundRect(ctx, -hw - 3, -hh - 3, log.len + 6, log.thick + 6, hh + 3);
        ctx.stroke();

        // Bark body
        ctx.fillStyle = "#8a5228";
        ctx.strokeStyle = "#45230b";
        ctx.lineWidth = 2.5;
        this.roundRect(ctx, -hw, -hh, log.len, log.thick, hh);
        ctx.fill();
        ctx.stroke();

        // Bark texture streaks
        ctx.strokeStyle = "#5c3313";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-hw + 14, -hh * 0.35);
        ctx.lineTo(hw - 18, -hh * 0.35);
        ctx.moveTo(-hw + 22, hh * 0.32);
        ctx.lineTo(hw - 14, hh * 0.32);
        ctx.stroke();

        // Cut wood ends
        ctx.fillStyle = "#e0b377";
        ctx.beginPath();
        ctx.arc(-hw + 4, 0, hh - 3, 0, Math.PI * 2);
        ctx.arc(hw - 4, 0, hh - 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    drawSecretCurtains(ctx, secrets, camTop, camBottom, time) {
      for (const sec of secrets) {
        const c = sec.curtain;
        if (c.y + c.h < camTop || c.y - c.h > camBottom) continue;

        ctx.save();
        ctx.globalAlpha = sec.discovered ? 0.25 : 0.92;
        ctx.translate(c.x, c.y);

        // Hanging vine leaves
        const count = 6;
        for (let i = 0; i < count; i++) {
          const lx = -c.w / 2 + (i + 0.5) * (c.w / count);
          const sway = Math.sin(time * 2.5 + i) * 4;
          const spread = sec.discovered ? (i < count / 2 ? -22 : 22) : 0;

          ctx.fillStyle = i % 2 === 0 ? "#2e9643" : "#49ba57";
          ctx.strokeStyle = "#195726";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(lx + sway + spread, 0, 14, c.h * 0.55, sway * 0.03, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Subtle firefly glints to hint at hidden route
        if (!sec.discovered) {
          for (let g = 0; g < 3; g++) {
            const gx = Math.sin(time * 2 + g * 2.1) * (c.w * 0.36);
            const gy = Math.cos(time * 2.7 + g * 1.4) * 10;
            const alpha = 0.45 + 0.45 * Math.sin(time * 5 + g);
            ctx.fillStyle = `rgba(255, 238, 120, ${alpha})`;
            ctx.beginPath();
            ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    drawBoat(ctx, boat, time) {
      // Blink during invulnerability frames
      if (boat.invulnTimer > 0 && Math.floor(boat.invulnTimer * 14) % 2 === 0) {
        ctx.save();
        ctx.globalAlpha = 0.45;
      } else {
        ctx.save();
      }

      ctx.translate(boat.x, boat.y);
      ctx.rotate(boat.angle + Math.PI / 2); // Boat SVG/drawing points UP (-Y) when angle == -PI/2

      const bob = Math.sin(time * 5) * 1.2;
      ctx.scale(1 + bob * 0.015, 1 - bob * 0.015);

      // Boost glow behind stern
      if (boat.boostActiveTimer > 0) {
        ctx.fillStyle = "rgba(94, 247, 255, 0.55)";
        ctx.beginPath();
        ctx.ellipse(0, 26, 12, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Drop shadow in water
      ctx.fillStyle = "rgba(0, 22, 40, 0.32)";
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.quadraticCurveTo(18, -4, 14, 22);
      ctx.lineTo(-14, 22);
      ctx.quadraticCurveTo(-18, -4, 0, -24);
      ctx.fill();

      // Hull outer
      ctx.fillStyle = "#b56930";
      ctx.strokeStyle = "#452109";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.quadraticCurveTo(17, -6, 13, 20);
      ctx.lineTo(-13, 20);
      ctx.quadraticCurveTo(-17, -6, 0, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner deck
      ctx.fillStyle = "#df9a57";
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.quadraticCurveTo(11, -3, 9, 16);
      ctx.lineTo(-9, 16);
      ctx.quadraticCurveTo(-11, -3, 0, -19);
      ctx.closePath();
      ctx.fill();

      // Wooden benches
      ctx.fillStyle = "#8a4b1f";
      ctx.fillRect(-9, -4, 18, 5);
      ctx.fillRect(-8, 7, 16, 5);

      // Little Explorer Captain Hat / Character
      ctx.fillStyle = "#2b6eb5";
      ctx.beginPath();
      ctx.arc(0, 2, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffca28";
      ctx.strokeStyle = "#452109";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 1, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bow Pennant Flag
      const flutter = Math.sin(time * 10) * 3;
      ctx.fillStyle = "#e64a45";
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(9 + flutter, -18);
      ctx.lineTo(0, -14);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    drawParticles(ctx, list) {
      for (const p of list) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawPopups(ctx, popups) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const pop of popups) {
        const alpha = Math.min(1, pop.life / 0.4);
        ctx.globalAlpha = alpha;
        ctx.font = "900 17px Trebuchet MS, sans-serif";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#2c1b0e";
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color || "#ffe26a";
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    drawObjectiveArrows(ctx, state, vp) {
      const targets = [];
      for (const b of state.beacons) {
        if (!b.collected) targets.push({ x: b.x, y: b.y, color: "#5effb8", label: "BEACON" });
      }
      if (state.level.requiredObjectives.requireCrown) {
        for (const t of state.treasures) {
          if (t.isCrown && !t.collected) {
            targets.push({ x: t.x, y: t.y, color: "#ffd538", label: "CROWN" });
          }
        }
      }

      const cam = state.camera;
      for (const tgt of targets) {
        const sx = tgt.x - cam.x;
        const sy = tgt.y - cam.y;
        // Only show arrow if target is outside visible viewport
        if (sx >= 24 && sx <= vp.width - 24 && sy >= 50 && sy <= vp.height - 24) {
          continue;
        }
        const cx = vp.width / 2;
        const cy = vp.height / 2;
        const ang = Math.atan2(sy - cy, sx - cx);
        const padX = Math.max(40, Math.min(vp.width - 40, sx));
        const padY = Math.max(76, Math.min(vp.height - 40, sy));

        ctx.save();
        ctx.translate(padX, padY);
        ctx.rotate(ang);
        ctx.fillStyle = tgt.color;
        ctx.strokeStyle = "#2c1b0e";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-10, -9);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-10, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    roundRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + w - radius, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
      ctx.lineTo(x + w, y + h - radius);
      ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      ctx.lineTo(x + radius, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    }
  }

  global.RiverRenderer = RiverRenderer;
})(window);
/**
 * js/renderer.js
 * Cartoon-style HTML5 Canvas renderer for G0133: River Journey.
 */
(function (global) {
  "use strict";

  class RiverRenderer {
    constructor() {
      this.viewWidth = 960;
      this.viewHeight = 620;
    }

    /**
     * Computes responsive camera viewport dimensions in world units while
     * keeping the full river playable area comfortably framed on desktop & mobile.
     */
    computeViewport(canvasCssWidth, canvasCssHeight) {
      const aspect = canvasCssWidth / Math.max(1, canvasCssHeight);
      if (aspect >= 1.15) {
        // Landscape / Desktop
        this.viewHeight = 640;
        this.viewWidth = Math.min(1100, Math.max(780, Math.round(this.viewHeight * aspect)));
      } else {
        // Portrait / Narrow Mobile: show full river width (~760) and tall lookahead!
        this.viewWidth = 760;
        this.viewHeight = Math.min(1260, Math.max(760, Math.round(this.viewWidth / aspect)));
      }
      return { width: this.viewWidth, height: this.viewHeight };
    }

    render(ctx, state, canvasCssWidth, canvasCssHeight) {
      const { level, camera, boat, time } = state;
      if (!level) return;

      const vp = this.computeViewport(canvasCssWidth, canvasCssHeight);
      const scale = Math.min(canvasCssWidth / vp.width, canvasCssHeight / vp.height);
      const offsetX = (canvasCssWidth - vp.width * scale) * 0.5;
      const offsetY = (canvasCssHeight - vp.height * scale) * 0.5;

      ctx.save();
      ctx.fillStyle = level.theme.bankOuter;
      ctx.fillRect(0, 0, canvasCssWidth, canvasCssHeight);

      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      // Clip to virtual viewport
      ctx.beginPath();
      ctx.rect(0, 0, vp.width, vp.height);
      ctx.clip();

      ctx.save();
      ctx.translate(-camera.x, -camera.y);

      const camTop = camera.y - 120;
      const camBottom = camera.y + vp.height + 120;

      // 1. Water background
      this.drawWater(ctx, level, camTop, camBottom, time);

      // 2. Current zones (underwater flow chevrons)
      this.drawCurrentZones(ctx, level.currents, camTop, camBottom, time);

      // 3. Whirlpools
      this.drawWhirlpools(ctx, level.whirlpools, camTop, camBottom, time);

      // 4. Riverbanks (sand + inner grass + outer grass + shoreline props)
      this.drawRiverBanks(ctx, level, camTop, camBottom, time);

      // 5. Islands
      this.drawIslands(ctx, level, camTop, camBottom, time);

      // 6. Lilypads
      this.drawLilypads(ctx, level.lilypads, camTop, camBottom, time);

      // 7. Destination Dock
      this.drawDock(ctx, state, time);

      // 8. Collectibles (Coins, Treasures, Beacons)
      this.drawCoins(ctx, state.coins, camTop, camBottom, time);
      this.drawTreasures(ctx, state.treasures, camTop, camBottom, time);
      this.drawBeacons(ctx, state.beacons, camTop, camBottom, time);

      // 9. Obstacles (Rocks & Moving Logs)
      this.drawRocks(ctx, level.rocks, camTop, camBottom);
      this.drawLogs(ctx, state.logs, camTop, camBottom);

      // 10. Boat wake & Boat
      this.drawParticles(ctx, state.wakeParticles);
      this.drawBoat(ctx, boat, time);

      // 11. Secret Vine Curtains (drawn over boat/channel entrance so you sail through!)
      this.drawSecretCurtains(ctx, state.secrets, camTop, camBottom, time);

      // 12. Foreground particles & floating score popups
      this.drawParticles(ctx, state.fxParticles);
      this.drawPopups(ctx, state.popups);

      ctx.restore();

      // 13. Screen-space objective guidance arrows (if beacons/crown are off-screen)
      this.drawObjectiveArrows(ctx, state, vp);

      ctx.restore();
    }

    drawWater(ctx, level, camTop, camBottom, time) {
      const grad = ctx.createLinearGradient(0, camTop, 0, camBottom);
      grad.addColorStop(0, level.theme.waterTop);
      grad.addColorStop(1, level.theme.waterBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(-400, camTop, level.worldWidth + 800, camBottom - camTop);

      // Animated water ripple lines flowing downstream (+y)
      ctx.strokeStyle = level.theme.foam;
      ctx.lineCap = "round";
      const speed = Math.max(35, level.baseCurrent * 1.15);
      const spacing = 95;
      const startRow = Math.floor(camTop / spacing) - 1;
      const endRow = Math.ceil(camBottom / spacing) + 1;

      for (let row = startRow; row <= endRow; row++) {
        for (let col = 0; col < 5; col++) {
          const seed = row * 31 + col * 17;
          const x = 140 + ((Math.abs(Math.sin(seed)) * 720) % 720);
          const yOffset = (time * speed + (col * 43 + row * 19)) % spacing;
          const y = row * spacing + yOffset;
          const len = 18 + (Math.abs(Math.cos(seed)) * 22);
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + Math.sin(time * 2 + col) * 4, y + len * 0.5, x, y + len);
          ctx.stroke();
        }
      }
    }

    drawCurrentZones(ctx, currents, camTop, camBottom, time) {
      for (const c of currents) {
        if (c.y + c.h < camTop || c.y > camBottom) continue;

        ctx.save();
        ctx.fillStyle = "rgba(130, 235, 255, 0.16)";
        this.roundRect(ctx, c.x, c.y, c.w, c.h, 24);
        ctx.fill();

        ctx.strokeStyle = "rgba(215, 250, 255, 0.45)";
        ctx.lineWidth = 3;
        const angle = Math.atan2(c.vy, c.vx);
        const cols = Math.max(2, Math.floor(c.w / 75));
        const rows = Math.max(2, Math.floor(c.h / 75));

        for (let r = 0; r < rows; r++) {
          for (let col = 0; col < cols; col++) {
            const cellX = c.x + (col + 0.5) * (c.w / cols);
            const flow = ((time * 90 + r * 40) % c.h);
            const cellY = c.y + ((r * (c.h / rows) + flow) % c.h);

            ctx.save();
            ctx.translate(cellX, cellY);
            ctx.rotate(angle);
            ctx.beginPath();
            ctx.moveTo(-10, -8);
            ctx.lineTo(4, 0);
            ctx.lineTo(-10, 8);
            ctx.stroke();
            ctx.restore();
          }
        }
        ctx.restore();
      }
    }

    drawWhirlpools(ctx, whirlpools, camTop, camBottom, time) {
      for (const wp of whirlpools) {
        if (wp.y + wp.outerR < camTop || wp.y - wp.outerR > camBottom) continue;

        ctx.save();
        ctx.translate(wp.x, wp.y);

        // Outer pull warning ring
        const grad = ctx.createRadialGradient(0, 0, wp.coreR * 0.3, 0, 0, wp.outerR);
        grad.addColorStop(0, "rgba(7, 30, 52, 0.88)");
        grad.addColorStop(0.35, "rgba(16, 75, 118, 0.58)");
        grad.addColorStop(1, "rgba(46, 167, 217, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, wp.outerR, 0, Math.PI * 2);
        ctx.fill();

        // Rotating spiral arms
        ctx.rotate(time * 2.6 * wp.spin);
        ctx.strokeStyle = "rgba(225, 248, 255, 0.65)";
        ctx.lineCap = "round";
        for (let arm = 0; arm < 4; arm++) {
          ctx.save();
          ctx.rotate((arm * Math.PI) / 2);
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let t = 0.25; t <= 1; t += 0.08) {
            const rad = wp.coreR * 0.5 + t * (wp.outerR * 0.8);
            const ang = t * 2.2 * wp.spin;
            const px = Math.cos(ang) * rad;
            const py = Math.sin(ang) * rad;
            if (t === 0.25) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.restore();
        }

        // Danger core eye
        ctx.fillStyle = "#062138";
        ctx.beginPath();
        ctx.arc(0, 0, wp.coreR * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#8ce7ff";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.restore();
      }
    }

    drawRiverBanks(ctx, level, camTop, camBottom, time) {
      const step = 28;
      const yStart = Math.max(0, Math.floor(camTop / step) * step - step);
      const yEnd = Math.min(level.height, Math.ceil(camBottom / step) * step + step);
      const pts = [];

      for (let y = yStart; y <= yEnd; y += step) {
        const b = global.RiverLevels.getRiverBoundsAt(level, y);
        pts.push({ y, left: b.left, right: b.right });
      }
      if (pts.length < 2) return;

      // Left Bank: Sand rim -> Inner Grass -> Outer Grass
      this.drawBankPolygon(ctx, pts, "left", 0, level.theme.sand, 16);
      this.drawBankPolygon(ctx, pts, "left", 0, level.theme.bankInner, 0);
      this.drawBankPolygon(ctx, pts, "left", -26, level.theme.bankOuter, 0);

      // Right Bank
      this.drawBankPolygon(ctx, pts, "right", 0, level.theme.sand, 16);
      this.drawBankPolygon(ctx, pts, "right", 0, level.theme.bankInner, 0);
      this.drawBankPolygon(ctx, pts, "right", 26, level.theme.bankOuter, 0);

      // Bank shoreline trees/bushes deterministic along y
      const treeSpacing = 140;
      const tStart = Math.max(80, Math.floor(yStart / treeSpacing) * treeSpacing);
      const tEnd = Math.min(level.height - 80, yEnd);
      for (let ty = tStart; ty <= tEnd; ty += treeSpacing) {
        const b = global.RiverLevels.getRiverBoundsAt(level, ty);
        const sway = Math.sin(time * 1.6 + ty * 0.02) * 2.5;
        // Left tree/bush
        const lx = b.left - 58 - ((ty * 13) % 35);
        this.drawTree(ctx, lx + sway, ty, 24 + ((ty * 7) % 10), level.id);
        // Right tree/bush
        const rx = b.right + 58 + ((ty * 17) % 35);
        this.drawTree(ctx, rx + sway, ty + 35, 24 + ((ty * 11) % 10), level.id);
      }
    }

    drawBankPolygon(ctx, pts, side, xShift, color, expandWater) {
      ctx.fillStyle = color;
      ctx.beginPath();
      if (side === "left") {
        ctx.moveTo(-400, pts[0].y);
        for (const p of pts) {
          ctx.lineTo(p.left + xShift + expandWater, p.y);
        }
        ctx.lineTo(-400, pts[pts.length - 1].y);
      } else {
        ctx.moveTo(1400, pts[0].y);
        for (const p of pts) {
          ctx.lineTo(p.right + xShift - expandWater, p.y);
        }
        ctx.lineTo(1400, pts[pts.length - 1].y);
      }
      ctx.closePath();
      ctx.fill();
    }

    drawTree(ctx, x, y, r, levelId) {
      ctx.save();
      // Shadow
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.beginPath();
      ctx.ellipse(x + 5, y + 7, r, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();

      // Foliage palette varies slightly by level
      const mainColor = levelId === 4 ? "#4e6b48" : levelId === 5 ? "#b55b2a" : "#2f8f46";
      const hiColor = levelId === 4 ? "#6f9264" : levelId === 5 ? "#e0873c" : "#56bd62";

      ctx.fillStyle = mainColor;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hiColor;
      ctx.beginPath();
      ctx.arc(x - r * 0.24, y - r * 0.24, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawIslands(ctx, level, camTop, camBottom, time) {
      for (const isl of level.islands) {
        if (isl.y + isl.ry < camTop || isl.y - isl.ry > camBottom) continue;

        ctx.save();
        // Shallow water foam rim
        ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(isl.x, isl.y, isl.rx + 8, isl.ry + 8, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Sand bank
        ctx.fillStyle = level.theme.sand;
        ctx.beginPath();
        ctx.ellipse(isl.x, isl.y, isl.rx, isl.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Grass core
        ctx.fillStyle = level.theme.bankInner;
        ctx.beginPath();
        ctx.ellipse(isl.x, isl.y, isl.rx * 0.8, isl.ry * 0.84, 0, 0, Math.PI * 2);
        ctx.fill();

        // Decorative island trees
        const sway = Math.sin(time * 2 + isl.y) * 2;
        this.drawTree(ctx, isl.x + sway, isl.y - isl.ry * 0.32, 22, level.id);
        this.drawTree(ctx, isl.x - 10 + sway, isl.y + isl.ry * 0.28, 19, level.id);
        ctx.restore();
      }
    }

    drawLilypads(ctx, pads, camTop, camBottom, time) {
      for (const p of pads) {
        if (p.y + p.r < camTop || p.y - p.r > camBottom) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.sin(time + p.x) * 0.12);
        ctx.fillStyle = "#3ca84f";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, p.r, 0.25, Math.PI * 2 - 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#226b31";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Little flower
        ctx.fillStyle = "#ff9cc2";
        ctx.beginPath();
        ctx.arc(-p.r * 0.25, -p.r * 0.15, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawDock(ctx, state, time) {
      const d = state.level.dock;
      const unlocked = state.dockUnlocked;

      ctx.save();
      ctx.translate(d.x, d.y);

      // Glow if unlocked
      if (unlocked) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 4);
        ctx.fillStyle = `rgba(92, 245, 148, ${0.2 + pulse * 0.2})`;
        this.roundRect(ctx, -d.w * 0.6, -d.h * 0.65, d.w * 1.2, d.h * 1.3, 18);
        ctx.fill();
      }

      // Wooden pier planks
      ctx.fillStyle = "#8c5426";
      ctx.strokeStyle = "#47260d";
      ctx.lineWidth = 3;
      this.roundRect(ctx, -d.w / 2, -d.h / 2, d.w, d.h, 8);
      ctx.fill();
      ctx.stroke();

      // Plank seams
      ctx.strokeStyle = "#5c3313";
      ctx.lineWidth = 2;
      for (let px = -d.w / 2 + 18; px < d.w / 2; px += 18) {
        ctx.beginPath();
        ctx.moveTo(px, -d.h / 2 + 3);
        ctx.lineTo(px, d.h / 2 - 3);
        ctx.stroke();
      }

      // Mooring posts
      const corners = [
        [-d.w / 2 + 6, -d.h / 2 + 6],
        [d.w / 2 - 6, -d.h / 2 + 6],
        [-d.w / 2 + 6, d.h / 2 - 6],
        [d.w / 2 - 6, d.h / 2 - 6]
      ];
      for (const [cx, cy] of corners) {
        ctx.fillStyle = "#d9a062";
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#47260d";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Harbor Banner Label
      ctx.fillStyle = unlocked ? "#1d8a4b" : "#9c332b";
      this.roundRect(ctx, -64, -15, 128, 30, 8);
      ctx.fill();
      ctx.strokeStyle = "#fff6e0";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(unlocked ? "🏁 HARBOR DOCK" : "🔒 LOCKED DOCK", 0, 1);

      ctx.restore();
    }

    drawCoins(ctx, coins, camTop, camBottom, time) {
      for (const c of coins) {
        if (c.collected) continue;
        if (c.y + 20 < camTop || c.y - 20 > camBottom) continue;

        const spinScale = Math.max(0.25, Math.abs(Math.cos(time * 4 + c.x * 0.05)));
        const bob = Math.sin(time * 3.5 + c.y * 0.03) * 3;

        ctx.save();
        ctx.translate(c.x, c.y + bob);

        // Soft glow
        ctx.fillStyle = "rgba(255, 215, 64, 0.24)";
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fill();

        ctx.scale(spinScale, 1);
        ctx.fillStyle = "#ffca28";
        ctx.strokeStyle = "#9c6200";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fff4a8";
        ctx.beginPath();
        ctx.arc(-3, -3, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawTreasures(ctx, treasures, camTop, camBottom, time) {
      for (const t of treasures) {
        if (t.collected) continue;
        if (t.y + 30 < camTop || t.y - 30 > camBottom) continue;

        const pulse = 1 + Math.sin(time * 4 + t.x) * 0.06;
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.scale(pulse, pulse);

        // Halo
        ctx.fillStyle = t.isCrown ? "rgba(255, 230, 80, 0.35)" : "rgba(255, 200, 60, 0.28)";
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();

        if (t.isCrown) {
          // Golden River Crown (Final Treasure!)
          ctx.fillStyle = "#ffd538";
          ctx.strokeStyle = "#7a4400";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-16, 10);
          ctx.lineTo(-18, -10);
          ctx.lineTo(-7, 0);
          ctx.lineTo(0, -16);
          ctx.lineTo(7, 0);
          ctx.lineTo(18, -10);
          ctx.lineTo(16, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Crown jewels
          ctx.fillStyle = "#e63946";
          ctx.beginPath();
          ctx.arc(0, 2, 3.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Treasure Chest
          ctx.fillStyle = "#8a4b1e";
          ctx.strokeStyle = "#3b1c07";
          ctx.lineWidth = 2.5;
          this.roundRect(ctx, -17, -12, 34, 24, 5);
          ctx.fill();
          ctx.stroke();

          // Gold trim & lock
          ctx.fillStyle = "#ffd13b";
          ctx.fillRect(-17, -2, 34, 5);
          this.roundRect(ctx, -4, -4, 8, 10, 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawBeacons(ctx, beacons, camTop, camBottom, time) {
      for (const b of beacons) {
        if (b.collected) continue;
        if (b.y + 30 < camTop || b.y - 30 > camBottom) continue;

        const ring = 18 + Math.sin(time * 5) * 4;
        ctx.save();
        ctx.translate(b.x, b.y);

        // Pulsing beacon wave
        ctx.strokeStyle = "rgba(72, 255, 195, 0.7)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, ring, 0, Math.PI * 2);
        ctx.stroke();

        // Floating buoy body
        ctx.fillStyle = "#ff5c4d";
        ctx.strokeStyle = "#4a1712";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glowing green core
        ctx.fillStyle = "#5effb8";
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    drawRocks(ctx, rocks, camTop, camBottom) {
      for (const r of rocks) {
        if (r.y + r.r < camTop || r.y - r.r > camBottom) continue;

        ctx.save();
        ctx.translate(r.x, r.y);

        // Water foam ring around base
        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 2, r.r + 3, 0, Math.PI * 2);
        ctx.stroke();

        // Main boulder
        ctx.fillStyle = "#6e7b85";
        ctx.strokeStyle = "#364047";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, r.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Highlight facet
        ctx.fillStyle = "#95a3ad";
        ctx.beginPath();
        ctx.arc(-r.r * 0.26, -r.r * 0.25, r.r * 0.48, 0, Math.PI * 2);
        ctx.fill();

        // Moss patch
        ctx.fillStyle = "#4f9d4c";
        ctx.beginPath();
        ctx.ellipse(r.r * 0.22, -r.r * 0.2, r.r * 0.34, r.r * 0.22, 0.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    drawLogs(ctx, logs, camTop, camBottom) {
      for (const log of logs) {
        if (log.y + log.len < camTop || log.y - log.len > camBottom) continue;

        ctx.save();
        ctx.translate(log.x, log.y);
        ctx.rotate(log.angle || 0);

        const hw = log.len / 2;
        const hh = log.thick / 2;

        // Water ripple around log
        ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
        ctx.lineWidth = 3;
        this.roundRect(ctx, -hw - 3, -hh - 3, log.len + 6, log.thick + 6, hh + 3);
        ctx.stroke();

        // Bark body
        ctx.fillStyle = "#8a5228";
        ctx.strokeStyle = "#45230b";
        ctx.lineWidth = 2.5;
        this.roundRect(ctx, -hw, -hh, log.len, log.thick, hh);
        ctx.fill();
        ctx.stroke();

        // Bark texture streaks
        ctx.strokeStyle = "#5c3313";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-hw + 14, -hh * 0.35);
        ctx.lineTo(hw - 18, -hh * 0.35);
        ctx.moveTo(-hw + 22, hh * 0.32);
        ctx.lineTo(hw - 14, hh * 0.32);
        ctx.stroke();

        // Cut wood ends
        ctx.fillStyle = "#e0b377";
        ctx.beginPath();
        ctx.arc(-hw + 4, 0, hh - 3, 0, Math.PI * 2);
        ctx.arc(hw - 4, 0, hh - 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    drawSecretCurtains(ctx, secrets, camTop, camBottom, time) {
      for (const sec of secrets) {
        const c = sec.curtain;
        if (c.y + c.h < camTop || c.y - c.h > camBottom) continue;

        ctx.save();
        ctx.globalAlpha = sec.discovered ? 0.25 : 0.92;
        ctx.translate(c.x, c.y);

        // Hanging vine leaves
        const count = 6;
        for (let i = 0; i < count; i++) {
          const lx = -c.w / 2 + (i + 0.5) * (c.w / count);
          const sway = Math.sin(time * 2.5 + i) * 4;
          const spread = sec.discovered ? (i < count / 2 ? -22 : 22) : 0;

          ctx.fillStyle = i % 2 === 0 ? "#2e9643" : "#49ba57";
          ctx.strokeStyle = "#195726";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(lx + sway + spread, 0, 14, c.h * 0.55, sway * 0.03, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Subtle firefly glints to hint at hidden route
        if (!sec.discovered) {
          for (let g = 0; g < 3; g++) {
            const gx = Math.sin(time * 2 + g * 2.1) * (c.w * 0.36);
            const gy = Math.cos(time * 2.7 + g * 1.4) * 10;
            const alpha = 0.45 + 0.45 * Math.sin(time * 5 + g);
            ctx.fillStyle = `rgba(255, 238, 120, ${alpha})`;
            ctx.beginPath();
            ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    drawBoat(ctx, boat, time) {
      // Blink during invulnerability frames
      if (boat.invulnTimer > 0 && Math.floor(boat.invulnTimer * 14) % 2 === 0) {
        ctx.save();
        ctx.globalAlpha = 0.45;
      } else {
        ctx.save();
      }

      ctx.translate(boat.x, boat.y);
      ctx.rotate(boat.angle + Math.PI / 2); // Boat SVG/drawing points UP (-Y) when angle == -PI/2

      const bob = Math.sin(time * 5) * 1.2;
      ctx.scale(1 + bob * 0.015, 1 - bob * 0.015);

      // Boost glow behind stern
      if (boat.boostActiveTimer > 0) {
        ctx.fillStyle = "rgba(94, 247, 255, 0.55)";
        ctx.beginPath();
        ctx.ellipse(0, 26, 12, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Drop shadow in water
      ctx.fillStyle = "rgba(0, 22, 40, 0.32)";
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.quadraticCurveTo(18, -4, 14, 22);
      ctx.lineTo(-14, 22);
      ctx.quadraticCurveTo(-18, -4, 0, -24);
      ctx.fill();

      // Hull outer
      ctx.fillStyle = "#b56930";
      ctx.strokeStyle = "#452109";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.quadraticCurveTo(17, -6, 13, 20);
      ctx.lineTo(-13, 20);
      ctx.quadraticCurveTo(-17, -6, 0, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner deck
      ctx.fillStyle = "#df9a57";
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.quadraticCurveTo(11, -3, 9, 16);
      ctx.lineTo(-9, 16);
      ctx.quadraticCurveTo(-11, -3, 0, -19);
      ctx.closePath();
      ctx.fill();

      // Wooden benches
      ctx.fillStyle = "#8a4b1f";
      ctx.fillRect(-9, -4, 18, 5);
      ctx.fillRect(-8, 7, 16, 5);

      // Little Explorer Captain Hat / Character
      ctx.fillStyle = "#2b6eb5";
      ctx.beginPath();
      ctx.arc(0, 2, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffca28";
      ctx.strokeStyle = "#452109";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 1, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bow Pennant Flag
      const flutter = Math.sin(time * 10) * 3;
      ctx.fillStyle = "#e64a45";
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(9 + flutter, -18);
      ctx.lineTo(0, -14);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    drawParticles(ctx, list) {
      for (const p of list) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawPopups(ctx, popups) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const pop of popups) {
        const alpha = Math.min(1, pop.life / 0.4);
        ctx.globalAlpha = alpha;
        ctx.font = "900 17px Trebuchet MS, sans-serif";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#2c1b0e";
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color || "#ffe26a";
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    drawObjectiveArrows(ctx, state, vp) {
      const targets = [];
      for (const b of state.beacons) {
        if (!b.collected) targets.push({ x: b.x, y: b.y, color: "#5effb8", label: "BEACON" });
      }
      if (state.level.requiredObjectives.requireCrown) {
        for (const t of state.treasures) {
          if (t.isCrown && !t.collected) {
            targets.push({ x: t.x, y: t.y, color: "#ffd538", label: "CROWN" });
          }
        }
      }

      const cam = state.camera;
      for (const tgt of targets) {
        const sx = tgt.x - cam.x;
        const sy = tgt.y - cam.y;
        // Only show arrow if target is outside visible viewport
        if (sx >= 24 && sx <= vp.width - 24 && sy >= 50 && sy <= vp.height - 24) {
          continue;
        }
        const cx = vp.width / 2;
        const cy = vp.height / 2;
        const ang = Math.atan2(sy - cy, sx - cx);
        const padX = Math.max(40, Math.min(vp.width - 40, sx));
        const padY = Math.max(76, Math.min(vp.height - 40, sy));

        ctx.save();
        ctx.translate(padX, padY);
        ctx.rotate(ang);
        ctx.fillStyle = tgt.color;
        ctx.strokeStyle = "#2c1b0e";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-10, -9);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-10, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    roundRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + w - radius, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
      ctx.lineTo(x + w, y + h - radius);
      ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      ctx.lineTo(x + radius, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    }
  }

  global.RiverRenderer = RiverRenderer;
})(window);

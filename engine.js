/**
 * js/engine.js
 * Core 2D physics, collision detection, particle system, and gameplay loop for G0133: River Journey.
 */
(function (global) {
  "use strict";

  class RiverGameEngine {
    constructor(renderer, audio, callbacks) {
      this.renderer = renderer;
      this.audio = audio;
      this.callbacks = callbacks || {};

      this.state = {
        mode: "idle", // "idle" | "playing" | "paused" | "ended"
        level: null,
        time: 0,
        elapsed: 0,
        score: 0,
        lives: 3,
        maxLives: 3,
        dockUnlocked: false,
        dockWarnCooldown: 0,
        whirlpoolSoundCooldown: 0,
        camera: { x: 0, y: 0 },
        boat: {
          x: 500,
          y: 2400,
          vx: 0,
          vy: 0,
          angle: -Math.PI / 2,
          r: 17,
          invulnTimer: 0,
          boostActiveTimer: 0,
          boostCooldownTimer: 0,
          boostMaxCooldown: 2.2
        },
        logs: [],
        coins: [],
        treasures: [],
        beacons: [],
        secrets: [],
        wakeParticles: [],
        fxParticles: [],
        popups: [],
        shakeTimer: 0
      };

      this.input = {
        ix: 0,
        iy: 0,
        boostPressed: false
      };
    }

    loadLevel(levelDef) {
      const s = this.state;
      s.level = levelDef;
      s.mode = "playing";
      s.elapsed = 0;
      s.score = 0;
      s.lives = s.maxLives;
      s.dockWarnCooldown = 0;
      s.whirlpoolSoundCooldown = 0;
      s.shakeTimer = 0;

      const startY = levelDef.height - 140;
      const bounds = global.RiverLevels.getRiverBoundsAt(levelDef, startY);
      const startX = (bounds.left + bounds.right) * 0.5;

      s.boat = {
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        r: 17,
        invulnTimer: 1.0,
        boostActiveTimer: 0,
        boostCooldownTimer: 0,
        boostMaxCooldown: 2.2
      };

      // Deep-clone dynamic level entities
      s.logs = levelDef.logs.map((l) => ({ ...l, baseX: l.x, baseY: l.y }));
      s.coins = levelDef.coins.map((c) => ({ ...c, collected: false }));
      s.treasures = levelDef.treasures.map((t) => ({ ...t, collected: false }));
      s.beacons = levelDef.beacons.map((b) => ({ ...b, collected: false }));
      s.secrets = levelDef.secrets.map((sec) => ({ ...sec, discovered: false }));

      s.wakeParticles = [];
      s.fxParticles = [];
      s.popups = [];

      this.updateDockUnlockState();
      this.updateCamera(1);
    }

    setupMenuBackdrop(levelDef) {
      this.loadLevel(levelDef);
      this.state.mode = "idle";
      this.state.camera.y = levelDef.height * 0.55;
    }

    setInput(ix, iy) {
      this.input.ix = ix;
      this.input.iy = iy;
    }

    triggerBoost() {
      const b = this.state.boat;
      if (this.state.mode !== "playing") return false;
      if (b.boostCooldownTimer > 0) return false;

      b.boostActiveTimer = 0.45;
      b.boostCooldownTimer = b.boostMaxCooldown;

      let dirX = this.input.ix;
      let dirY = this.input.iy;
      const mag = Math.hypot(dirX, dirY);
      if (mag > 0.15) {
        dirX /= mag;
        dirY /= mag;
      } else {
        dirX = Math.cos(b.angle);
        dirY = Math.sin(b.angle);
      }

      b.vx += dirX * 260;
      b.vy += dirY * 260;

      this.spawnBurst(b.x - dirX * 18, b.y - dirY * 18, "#8ff5ff", 14, 140);
      this.audio.boost();
      return true;
    }

    update(dt, canvasCssWidth, canvasCssHeight) {
      const clampedDt = Math.min(dt, 0.05);
      const s = this.state;
      if (!s.level) return;

      s.time += clampedDt;

      // In menu idle mode, gently pan camera and animate logs
      if (s.mode === "idle") {
        this.updateLogs(clampedDt);
        const vp = this.renderer.computeViewport(canvasCssWidth, canvasCssHeight);
        s.camera.x = (s.level.worldWidth - vp.width) * 0.5;
        s.camera.y = (s.level.height - vp.height) * (0.5 + 0.4 * Math.sin(s.time * 0.12));
        return;
      }

      if (s.mode !== "playing") return;

      s.elapsed += clampedDt;
      if (s.dockWarnCooldown > 0) s.dockWarnCooldown -= clampedDt;
      if (s.whirlpoolSoundCooldown > 0) s.whirlpoolSoundCooldown -= clampedDt;
      if (s.shakeTimer > 0) s.shakeTimer -= clampedDt;

      this.updateLogs(clampedDt);
      this.updateBoat(clampedDt);
      this.handleCollisions(clampedDt);
      this.updateParticles(clampedDt);
      this.updatePopups(clampedDt);
      this.updateCamera(clampedDt, canvasCssWidth, canvasCssHeight);
    }

    updateLogs(dt) {
      const s = this.state;
      for (const log of s.logs) {
        if (log.moveType === "horizontal") {
          const span = (log.maxX - log.minX) * 0.5;
          const center = (log.maxX + log.minX) * 0.5;
          const omega = log.speed / Math.max(40, span);
          log.x = center + Math.sin(s.time * omega + (log.phase || 0)) * span;
        } else if (log.moveType === "vertical") {
          log.y += log.speed * dt;
          if (log.y > log.maxY) log.y = log.minY;
        }
      }
    }

    updateBoat(dt) {
      const s = this.state;
      const b = s.boat;
      const lvl = s.level;

      if (b.invulnTimer > 0) b.invulnTimer = Math.max(0, b.invulnTimer - dt);
      if (b.boostActiveTimer > 0) b.boostActiveTimer = Math.max(0, b.boostActiveTimer - dt);
      if (b.boostCooldownTimer > 0) b.boostCooldownTimer = Math.max(0, b.boostCooldownTimer - dt);

      // Player steering acceleration
      const ix = this.input.ix;
      const iy = this.input.iy;
      const inputMag = Math.min(1, Math.hypot(ix, iy));
      const accel = b.boostActiveTimer > 0 ? 1150 : 800;

      b.vx += ix * accel * dt;
      b.vy += iy * accel * dt;

      // Global gentle downstream river push (+y)
      b.vy += lvl.baseCurrent * 1.45 * dt;

      // Localized strong current zones
      for (const c of lvl.currents) {
        if (b.x >= c.x && b.x <= c.x + c.w && b.y >= c.y && b.y <= c.y + c.h) {
          b.vx += c.vx * 2.2 * dt;
          b.vy += c.vy * 2.2 * dt;
        }
      }

      // Whirlpools radial pull + tangential swirl
      for (const wp of lvl.whirlpools) {
        const dx = wp.x - b.x;
        const dy = wp.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < wp.outerR && dist > 1) {
          const factor = 1 - dist / wp.outerR;
          const nx = dx / dist;
          const ny = dy / dist;
          const tx = -ny * wp.spin;
          const ty = nx * wp.spin;

          const pullForce = wp.pull * (0.45 + factor * 1.35);
          b.vx += (nx * pullForce + tx * pullForce * 0.72) * dt;
          b.vy += (ny * pullForce + ty * pullForce * 0.72) * dt;

          if (s.whirlpoolSoundCooldown <= 0 && factor > 0.35) {
            this.audio.whirlpool();
            s.whirlpoolSoundCooldown = 0.75;
          }
        }
      }

      // Water drag
      const damping = Math.exp(-3.1 * dt);
      b.vx *= damping;
      b.vy *= damping;

      // Cap max speed
      const maxSpeed = b.boostActiveTimer > 0 ? 480 : 300;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > maxSpeed) {
        b.vx = (b.vx / speed) * maxSpeed;
        b.vy = (b.vy / speed) * maxSpeed;
      }

      // Move boat
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Clamp to vertical world bounds
      b.y = Math.max(55, Math.min(lvl.height - 45, b.y));

      // Smoothly rotate boat toward input direction (or velocity if coasting strongly)
      if (inputMag > 0.12) {
        const targetAngle = Math.atan2(iy, ix);
        b.angle = this.lerpAngle(b.angle, targetAngle, Math.min(1, dt * 10));
      } else if (speed > 45) {
        const velAngle = Math.atan2(b.vy, b.vx);
        b.angle = this.lerpAngle(b.angle, velAngle, Math.min(1, dt * 4));
      }

      // Emit water wake trail particles
      if (speed > 25 && Math.random() < (b.boostActiveTimer > 0 ? 0.95 : 0.45)) {
        const sternX = b.x - Math.cos(b.angle) * 20 + (Math.random() - 0.5) * 10;
        const sternY = b.y - Math.sin(b.angle) * 20 + (Math.random() - 0.5) * 10;
        s.wakeParticles.push({
          x: sternX,
          y: sternY,
          vx: (Math.random() - 0.5) * 18,
          vy: 20 + Math.random() * 20,
          size: b.boostActiveTimer > 0 ? 6.5 : 4.2,
          life: 0.45,
          maxLife: 0.45,
          color: b.boostActiveTimer > 0 ? "rgba(170, 248, 255, 0.85)" : "rgba(255, 255, 255, 0.6)"
        });
      }
    }

    handleCollisions() {
      const s = this.state;
      const b = s.boat;
      const lvl = s.level;

      // 1. Riverbank clamping (gentle sandbank bounce)
      const bounds = global.RiverLevels.getRiverBoundsAt(lvl, b.y);
      const minX = bounds.left + b.r;
      const maxX = bounds.right - b.r;
      if (b.x < minX) {
        b.x = minX;
        if (b.vx < 0) b.vx *= -0.35;
      } else if (b.x > maxX) {
        b.x = maxX;
        if (b.vx > 0) b.vx *= -0.35;
      }

      // 2. Island collisions (smooth ellipse slide)
      for (const isl of lvl.islands) {
        const rx = isl.rx + b.r;
        const ry = isl.ry + b.r;
        const dx = b.x - isl.x;
        const dy = b.y - isl.y;
        const nx = dx / rx;
        const ny = dy / ry;
        const normSq = nx * nx + ny * ny;
        if (normSq < 1 && normSq > 0.0001) {
          const normDist = Math.sqrt(normSq);
          const pushScale = 1 / normDist;
          b.x = isl.x + dx * pushScale;
          b.y = isl.y + dy * pushScale;
          // Dampen velocity going into island
          const surfNx = (dx / (rx * rx));
          const surfNy = (dy / (ry * ry));
          const slen = Math.hypot(surfNx, surfNy) || 1;
          const unx = surfNx / slen;
          const uny = surfNy / slen;
          const vn = b.vx * unx + b.vy * uny;
          if (vn < 0) {
            b.vx -= 1.3 * vn * unx;
            b.vy -= 1.3 * vn * uny;
          }
        }
      }

      // 3. Static Rock collisions (circle vs circle)
      for (const rock of lvl.rocks) {
        const dx = b.x - rock.x;
        const dy = b.y - rock.y;
        const minDist = b.r + rock.r;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist) {
          const nx = dist > 0.01 ? dx / dist : 0;
          const ny = dist > 0.01 ? dy / dist : 1;
          b.x = rock.x + nx * (minDist + 2);
          b.y = rock.y + ny * (minDist + 2);
          b.vx = nx * 165;
          b.vy = ny * 165;
          this.damageBoat("Crashed into a river boulder!");
        }
      }

      // 4. Moving Log collisions (circle vs oriented box)
      for (const log of s.logs) {
        const cos = Math.cos(-(log.angle || 0));
        const sin = Math.sin(-(log.angle || 0));
        const dx = b.x - log.x;
        const dy = b.y - log.y;
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;

        const hw = log.len * 0.5;
        const hh = log.thick * 0.5;
        const cx = Math.max(-hw, Math.min(hw, lx));
        const cy = Math.max(-hh, Math.min(hh, ly));
        const distX = lx - cx;
        const distY = ly - cy;
        const dist = Math.hypot(distX, distY);

        if (dist < b.r) {
          let lnx = 0;
          let lny = 1;
          if (dist > 0.01) {
            lnx = distX / dist;
            lny = distY / dist;
          } else {
            // Center inside box: push out along shortest axis
            lny = ly >= 0 ? 1 : -1;
          }
          // Rotate normal back to world space
          const wCos = Math.cos(log.angle || 0);
          const wSin = Math.sin(log.angle || 0);
          const wnx = lnx * wCos - lny * wSin;
          const wny = lnx * wSin + lny * wCos;

          const push = b.r - dist + 3;
          b.x += wnx * push;
          b.y += wny * push;
          b.vx = wnx * 175;
          b.vy = wny * 175;
          this.damageBoat("Struck by a drifting log!");
        }
      }

      // 5. Whirlpool core hazard
      for (const wp of lvl.whirlpools) {
        const dx = b.x - wp.x;
        const dy = b.y - wp.y;
        const dist = Math.hypot(dx, dy);
        if (dist < wp.coreR + b.r * 0.4) {
          const nx = dist > 0.1 ? dx / dist : 0;
          const ny = dist > 0.1 ? dy / dist : 1;
          // Fling clear of the core so player can recover
          b.x = wp.x + nx * (wp.coreR + 36);
          b.y = wp.y + ny * (wp.coreR + 36);
          b.vx = nx * 240;
          b.vy = ny * 240;
          this.damageBoat("Swallowed by a swirling whirlpool!");
        }
      }

      // 6. Secret Vine Curtains & Hidden Routes
      for (const sec of s.secrets) {
        if (sec.discovered) continue;
        const c = sec.curtain;
        const z = sec.zone;
        const hitCurtain =
          Math.abs(b.x - c.x) < c.w * 0.5 + b.r &&
          Math.abs(b.y - c.y) < c.h * 0.5 + b.r;
        const inZone =
          b.x >= z.x && b.x <= z.x + z.w && b.y >= z.y && b.y <= z.y + z.h;

        if (hitCurtain || inZone) {
          sec.discovered = true;
          s.score += sec.bonus;
          this.spawnBurst(c.x, c.y, "#68e370", 20, 170);
          this.addPopup(b.x, b.y - 26, `+${sec.bonus} SECRET!`, "#7cff90");
          this.audio.secret();
          if (this.callbacks.onToast) {
            this.callbacks.onToast(`🌿 Secret Route Found: ${sec.name}!`);
          }
          if (this.callbacks.onHudUpdate) this.callbacks.onHudUpdate();
        }
      }

      // 7. Coins
      for (const coin of s.coins) {
        if (coin.collected) continue;
        if (Math.hypot(b.x - coin.x, b.y - coin.y) < b.r + 16) {
          coin.collected = true;
          s.score += 15;
          this.spawnBurst(coin.x, coin.y, "#ffe047", 10, 110);
          this.addPopup(coin.x, coin.y - 16, "+15", "#ffe047");
          this.audio.coin();
          if (this.callbacks.onHudUpdate) this.callbacks.onHudUpdate();
        }
      }

      // 8. Treasures & Crown
      for (const t of s.treasures) {
        if (t.collected) continue;
        if (Math.hypot(b.x - t.x, b.y - t.y) < b.r + 24) {
          t.collected = true;
          s.score += t.value;
          this.spawnBurst(t.x, t.y, "#ffd23f", 24, 180);
          this.addPopup(t.x, t.y - 22, `+${t.value} ${t.isCrown ? "CROWN!" : "TREASURE!"}`, "#ffd23f");
          this.audio.treasure();
          this.updateDockUnlockState();
          if (this.callbacks.onToast) {
            this.callbacks.onToast(`💎 Collected ${t.label} (+${t.value})!`);
          }
          if (this.callbacks.onHudUpdate) this.callbacks.onHudUpdate();
        }
      }

      // 9. River Beacons
      for (const beacon of s.beacons) {
        if (beacon.collected) continue;
        if (Math.hypot(b.x - beacon.x, b.y - beacon.y) < b.r + 22) {
          beacon.collected = true;
          s.score += 75;
          this.spawnBurst(beacon.x, beacon.y, "#5effb8", 22, 160);
          this.addPopup(beacon.x, beacon.y - 22, "+75 BEACON!", "#5effb8");
          this.audio.objective();
          this.updateDockUnlockState();
          const doneCount = s.beacons.filter((x) => x.collected).length;
          if (this.callbacks.onToast) {
            const msg = s.dockUnlocked
              ? `✅ All Beacons Activated! Head to the Harbor Dock!`
              : `📡 Beacon Activated (${doneCount}/${s.beacons.length})!`;
            this.callbacks.onToast(msg);
          }
          if (this.callbacks.onHudUpdate) this.callbacks.onHudUpdate();
        }
      }

      // 10. Destination Harbor Dock
      const dock = lvl.dock;
      if (
        Math.abs(b.x - dock.x) < dock.w * 0.5 + b.r * 0.5 &&
        Math.abs(b.y - dock.y) < dock.h * 0.5 + b.r * 0.5
      ) {
        if (s.dockUnlocked) {
          this.completeLevel();
        } else if (s.dockWarnCooldown <= 0) {
          s.dockWarnCooldown = 2.0;
          if (this.callbacks.onToast) {
            this.callbacks.onToast(this.getLockedDockMessage());
          }
        }
      }
    }

    updateDockUnlockState() {
      const s = this.state;
      const req = s.level.requiredObjectives || {};
      const beaconsOk = s.beacons.filter((b) => b.collected).length >= (req.beacons || 0);
      const treasuresOk = s.treasures.filter((t) => t.collected).length >= (req.treasures || 0);
      const crownOk = !req.requireCrown || s.treasures.some((t) => t.isCrown && t.collected);
      s.dockUnlocked = beaconsOk && treasuresOk && crownOk;
    }

    getLockedDockMessage() {
      const s = this.state;
      const req = s.level.requiredObjectives || {};
      if (req.requireCrown && !s.treasures.some((t) => t.isCrown && t.collected)) {
        return "👑 Claim the Golden River Crown first!";
      }
      if ((req.beacons || 0) > 0) {
        const done = s.beacons.filter((b) => b.collected).length;
        return `📡 Activate all River Beacons first (${done}/${req.beacons})!`;
      }
      if ((req.treasures || 0) > 0) {
        const done = s.treasures.filter((t) => t.collected).length;
        return `💎 Collect ${req.treasures} Treasures first (${done}/${req.treasures})!`;
      }
      return "Complete level objectives first!";
    }

    damageBoat(reason) {
      const s = this.state;
      const b = s.boat;
      if (b.invulnTimer > 0 || s.mode !== "playing") return;

      b.invulnTimer = 1.45;
      s.lives = Math.max(0, s.lives - 1);
      s.shakeTimer = 0.25;
      this.spawnBurst(b.x, b.y, "#ff7d52", 18, 175);
      this.addPopup(b.x, b.y - 24, "OUCH! -1 ❤️", "#ff756b");
      this.audio.hit();

      if (this.callbacks.onHudUpdate) this.callbacks.onHudUpdate();

      if (s.lives <= 0) {
        s.mode = "ended";
        this.audio.gameOver();
        if (this.callbacks.onGameOver) {
          this.callbacks.onGameOver(this.buildSummary(reason));
        }
      }
    }

    completeLevel() {
      const s = this.state;
      if (s.mode !== "playing") return;
      s.mode = "ended";

      // Time & hull bonuses
      const timeBonus = Math.max(0, Math.round((s.level.parTime - s.elapsed) * 4));
      const livesBonus = s.lives * 50;
      s.score += timeBonus + livesBonus;

      this.spawnBurst(s.boat.x, s.boat.y, "#ffe047", 30, 210);
      this.audio.win();

      if (this.callbacks.onLevelWin) {
        this.callbacks.onLevelWin(this.buildSummary("Harbor Reached!"));
      }
    }

    buildSummary(reason) {
      const s = this.state;
      const totalCoins = s.coins.length;
      const gotCoins = s.coins.filter((c) => c.collected).length;
      const totalTreasures = s.treasures.length;
      const gotTreasures = s.treasures.filter((t) => t.collected).length;
      const totalSecrets = s.secrets.length;
      const gotSecrets = s.secrets.filter((sec) => sec.discovered).length;

      const startY = s.level.height - 140;
      const endY = s.level.dock.y;
      const progress = Math.max(0, Math.min(1, (startY - s.boat.y) / Math.max(1, startY - endY)));

      // Calculate 1..3 stars on win
      let stars = 1;
      if (s.lives >= 2 && (s.elapsed <= s.level.parTime * 1.15 || gotCoins >= Math.ceil(totalCoins * 0.5))) {
        stars = 2;
      }
      if (s.lives === s.maxLives && gotCoins >= Math.ceil(totalCoins * 0.65) && (totalTreasures === 0 || gotTreasures >= 1)) {
        stars = 3;
      }

      return {
        levelId: s.level.id,
        levelName: s.level.name,
        score: s.score,
        elapsed: s.elapsed,
        lives: s.lives,
        stars,
        coins: gotCoins,
        totalCoins,
        treasures: gotTreasures + gotSecrets,
        totalTreasures: totalTreasures + totalSecrets,
        progressPct: Math.round(progress * 100),
        reason
      };
    }

    updateParticles(dt) {
      const stepList = (list) => {
        for (let i = list.length - 1; i >= 0; i--) {
          const p = list[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) list.splice(i, 1);
        }
      };
      stepList(this.state.wakeParticles);
      stepList(this.state.fxParticles);
    }

    updatePopups(dt) {
      const list = this.state.popups;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.y -= 36 * dt;
        p.life -= dt;
        if (p.life <= 0) list.splice(i, 1);
      }
    }

    updateCamera(dt, canvasCssWidth = 960, canvasCssHeight = 640) {
      const s = this.state;
      const vp = this.renderer.computeViewport(canvasCssWidth, canvasCssHeight);

      // Look slightly ahead (upward) of boat
      const targetX = s.boat.x - vp.width * 0.5;
      const targetY = s.boat.y - vp.height * 0.62;

      let clampedX;
      if (vp.width >= s.level.worldWidth) {
        clampedX = (s.level.worldWidth - vp.width) * 0.5;
      } else {
        clampedX = Math.max(0, Math.min(s.level.worldWidth - vp.width, targetX));
      }
      const clampedY = Math.max(0, Math.min(s.level.height - vp.height, targetY));

      const smooth = Math.min(1, dt * 8);
      s.camera.x += (clampedX - s.camera.x) * smooth;
      s.camera.y += (clampedY - s.camera.y) * smooth;

      if (s.shakeTimer > 0) {
        s.camera.x += (Math.random() - 0.5) * 9;
        s.camera.y += (Math.random() - 0.5) * 9;
      }
    }

    spawnBurst(x, y, color, count = 12, speed = 130) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.65);
        this.state.fxParticles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3.5 + Math.random() * 3.5,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          color
        });
      }
    }

    addPopup(x, y, text, color) {
      this.state.popups.push({ x, y, text, color, life: 1.05 });
    }

    lerpAngle(a, b, t) {
      let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      return a + diff * t;
    }
  }

  global.RiverGameEngine = RiverGameEngine;
})(window);

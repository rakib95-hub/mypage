
      (function () {
        "use strict";

        // ---- Pure math, easing & monotonic pause helpers ----
        function clamp(v, min, max) {
          return v < min ? min : v > max ? max : v;
        }
        function lerp(a, b, t) {
          return a + (b - a) * t;
        }
        function invLerp(a, b, v) {
          return clamp((v - a) / (b - a || 1), 0, 1);
        }
        function easeOutCubic(t) {
          t = clamp(t, 0, 1);
          return 1 - Math.pow(1 - t, 3);
        }
        function easeInOutCubic(t) {
          t = clamp(t, 0, 1);
          return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        }
        function easeOutBounce(t) {
          t = clamp(t, 0, 1);
          var n1 = 7.5625;
          var d1 = 2.75;
          if (t < 1 / d1) return n1 * t * t;
          if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
          if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
          return n1 * (t -= 2.625 / d1) * t + 0.984375;
        }

        // Monotonic work progress that holds completely flat while a fight & recovery occurs
        function workWithPause(lt, dur, pauseStart, pauseEnd, pauseAt) {
          if (lt <= 0) return 0;
          if (lt >= dur) return 1;
          if (lt < pauseStart) return lerp(0, pauseAt, lt / pauseStart);
          if (lt <= pauseEnd) return pauseAt;
          return lerp(pauseAt, 1, (lt - pauseEnd) / (dur - pauseEnd));
        }

        // Smooth damage envelope: ramps up instantly on kick landing, holds crooked while
        // knocked worker recovers, then smoothly straightens back to 0 as repairs happen!
        function damageEnvelope(lt, hitTime, holdEnd, repairEnd) {
          if (lt < hitTime) return 0;
          if (lt < hitTime + 0.25) return easeOutCubic((lt - hitTime) / 0.25);
          if (lt <= holdEnd) return 1;
          if (lt >= repairEnd) return 0;
          return 1 - easeInOutCubic((lt - holdEnd) / (repairEnd - holdEnd));
        }

        // 2-bone analytical inverse kinematics
        function solveIK(ax, ay, bx, by, len1, len2, bendDir) {
          var dx = bx - ax;
          var dy = by - ay;
          var dist = Math.hypot(dx, dy) || 0.0001;
          var maxR = len1 + len2 - 0.01;
          var minR = Math.abs(len1 - len2) + 0.01;
          var d = clamp(dist, minR, maxR);
          var base = Math.atan2(dy, dx);
          var cosA = clamp((len1 * len1 + d * d - len2 * len2) / (2 * len1 * d), -1, 1);
          var angleA = Math.acos(cosA);
          var jointAngle = base + angleA * bendDir;
          return {
            jx: ax + Math.cos(jointAngle) * len1,
            jy: ay + Math.sin(jointAngle) * len1,
            ex: ax + (dx / dist) * d,
            ey: ay + (dy / dist) * d
          };
        }

        // Dual side cranes place ALL letters from middle outward;
        // EXACTLY TWO fights: Cut (flying kick) & Weld (overhead throw slam).
        // Paint is calm and harmonious with zero fighting!
        var ACTS = {
          place:  { start: 0.0,  end: 5.8 },
          cut:    { start: 5.8,  end: 14.2 },
          weld:   { start: 14.2, end: 23.0 },
          paint:  { start: 23.0, end: 28.4 },
          finish: { start: 28.4, end: 32.6 }
        };
        var LOOP_DURATION = 32.6;

        var root = document.getElementById("projectsTitleAnim");
        if (!root) return;
        var canvas = root.querySelector("canvas");
        if (!canvas) return;
        var ctx = canvas.getContext("2d");
        if (!ctx) return;
        // Polyfill ctx.roundRect for mobile HTML viewers & older WebViews
        if (typeof ctx.roundRect !== "function") {
          ctx.roundRect = function (x, y, w, h, r) {
            r = Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2);
            this.moveTo(x + r, y);
            this.lineTo(x + w - r, y);
            this.quadraticCurveTo(x + w, y, x + w, y + r);
            this.lineTo(x + w, y + h - r);
            this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            this.lineTo(x + r, y + h);
            this.quadraticCurveTo(x, y + h, x, y + h - r);
            this.lineTo(x, y + r);
            this.quadraticCurveTo(x, y, x + r, y);
            this.closePath();
            return this;
          };
        }

        var prefixText = root.getAttribute("data-prefix") || "Projects & ";
        var accentText = root.getAttribute("data-accent") || "investigations";
        var fullText = prefixText + accentText;
        var accentStartIdx = prefixText.length;

        var reducedMotion = false;

        function readPalette() {
          var cs = getComputedStyle(document.documentElement);
          var isLight = document.documentElement.getAttribute("data-theme") === "light";
          return {
            bg: cs.getPropertyValue("--bg").trim() || (isLight ? "#f4f6f9" : "#080e19"),
            ink: cs.getPropertyValue("--text").trim() || (isLight ? "#0d1522" : "#edf4ff"),
            muted: cs.getPropertyValue("--muted").trim() || (isLight ? "#4b5a70" : "#98abc4"),
            line: cs.getPropertyValue("--line").trim() || (isLight ? "#d4dde8" : "#21324b"),
            accent: cs.getPropertyValue("--accent").trim() || (isLight ? "#b45309" : "#f59e0b"),
            steelFill: isLight ? "rgba(13, 21, 34, 0.08)" : "rgba(152, 171, 196, 0.14)",
            steelEdge: isLight ? "rgba(75, 90, 112, 0.65)" : "rgba(152, 171, 196, 0.58)",
            rawCutMetal: isLight ? "#64748b" : "#94a3b8",
            weldGlow: isLight ? "#d97706" : "#fde68a",
            crackRed: isLight ? "#dc2626" : "#fb7185",
            sparkHot: isLight ? "#b45309" : "#fff7d6",
            isLight: isLight
          };
        }

        // Exact glyph layout measurements
        var layout = {
          width: 900,
          height: 196,
          dpr: 1,
          fontSize: 44,
          fontFamily: 'Manrope, system-ui, -apple-system, sans-serif',
          baselineY: 148,
          capHeight: 32,
          descent: 10,
          charScale: 1,
          startX: 0,
          totalW: 520,
          ampIdx: fullText.indexOf("&"),
          glyphs: [],
          solidIndices: []
        };

        function measureLayout() {
          var rect = root.getBoundingClientRect();
          var w = Math.max(280, Math.round(rect.width || window.innerWidth - 40));
          var isMobile = w < 560;
          var h = isMobile ? 148 : 196;
          var dpr = Math.min(window.devicePixelRatio || 1, 2);

          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
          canvas.style.width = w + "px";
          canvas.style.height = h + "px";

          var cs = getComputedStyle(document.documentElement);
          var ff = cs.getPropertyValue("--sans").trim() || 'Manrope, system-ui, -apple-system, sans-serif';

          // Match the exact computed font size & weight of the portfolio's section <h2> headings
          var refH2 = document.querySelector("#about .section-top h2") ||
                      document.querySelector("section:not(#projects) .section-top h2");
          var refCs = refH2 ? getComputedStyle(refH2) : null;
          var targetFs = refCs ? parseFloat(refCs.fontSize) : clamp(window.innerWidth * 0.04, 32, 48);
          var fontWeight = refCs ? (refCs.fontWeight || "800") : "800";
          var maxAllowedW = Math.max(120, w - (isMobile ? 16 : 24));
          ctx.save();
          ctx.font = fontWeight + " " + targetFs + "px " + ff;
          var measuredW = ctx.measureText(fullText).width;
          if (measuredW > maxAllowedW) {
            targetFs = Math.max(18, targetFs * (maxAllowedW / measuredW));
          }
          ctx.font = fontWeight + " " + targetFs + "px " + ff;

          var mSample = ctx.measureText("Hp");
          var capH = mSample.actualBoundingBoxAscent || targetFs * 0.72;
          var desc = mSample.actualBoundingBoxDescent || targetFs * 0.22;
          var totalW = ctx.measureText(fullText).width;
          var startX = isMobile ? Math.max(4, (w - totalW) * 0.5) : 0;
          var baselineY = Math.round(h - Math.max(22, desc + 16));

          var glyphs = [];
          var solidIndices = [];
          for (var i = 0; i < fullText.length; i++) {
            var ch = fullText[i];
            var x0 = ctx.measureText(fullText.slice(0, i)).width;
            var x1 = ctx.measureText(fullText.slice(0, i + 1)).width;
            var gw = Math.max(2, x1 - x0);
            var isSpace = ch === " ";
            if (!isSpace) solidIndices.push(i);
            glyphs.push({
              i: i, ch: ch, isSpace: isSpace,
              isAccent: i >= accentStartIdx,
              isAmp: ch === "&",
              x: startX + x0, w: gw, cx: startX + x0 + gw * 0.5,
              ox: 0, oy: 0, rot: 0, sx: 1, sy: 1,
              rawBlock: 0, cutReveal: 0, seamAlpha: 0,
              weldHeat: 0, metalFill: 0, paintReveal: 0,
              crackAlpha: 0, paintChip: 0
            });
          }
          ctx.restore();

          layout.width = w;
          layout.height = h;
          layout.dpr = dpr;
          layout.fontSize = targetFs;
          layout.fontFamily = ff;
          layout.baselineY = baselineY;
          layout.capHeight = capH;
          layout.descent = desc;
          layout.charScale = clamp(targetFs / 42, 0.56, 1.06);
          layout.startX = startX;
          layout.totalW = totalW;
          layout.glyphs = glyphs;
          layout.solidIndices = solidIndices;
        }

        // Particles
        var particles = [];
        var ripples = [];
        var lastSpawnBucket = {};

        function shouldSpawn(key, interval, t) {
          var bucket = Math.floor(t / interval);
          if (lastSpawnBucket[key] !== bucket) {
            lastSpawnBucket[key] = bucket;
            return true;
          }
          return false;
        }

        function spawnSparks(x, y, count, color, speedMin, speedMax, spread, dirAngle, gravity) {
          for (var i = 0; i < count; i++) {
            var a = dirAngle + (Math.random() - 0.5) * spread;
            var sp = lerp(speedMin, speedMax, Math.random());
            particles.push({
              x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              life: 0, maxLife: 0.25 + Math.random() * 0.36,
              size: 1.4 + Math.random() * 2.2, color: color, kind: "spark",
              g: gravity == null ? 290 : gravity
            });
          }
        }

        function spawnShavings(x, y, count, color) {
          for (var i = 0; i < count; i++) {
            var a = -Math.PI * 0.5 + (Math.random() - 0.5) * 2.1;
            var sp = 35 + Math.random() * 72;
            particles.push({
              x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 6,
              vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20,
              rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 14,
              life: 0, maxLife: 0.48 + Math.random() * 0.38,
              size: 2.3 + Math.random() * 2.8, color: color, kind: "chip", g: 360
            });
          }
        }

        function spawnPaint(x, y, count, color) {
          for (var i = 0; i < count; i++) {
            var a = -Math.PI * 0.5 + (Math.random() - 0.5) * 2.5;
            var sp = 32 + Math.random() * 88;
            particles.push({
              x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 5,
              vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              life: 0, maxLife: 0.42 + Math.random() * 0.38,
              size: 1.8 + Math.random() * 2.8, color: color, kind: "dot", g: 245
            });
          }
        }

        function spawnDust(x, y, count, color) {
          for (var i = 0; i < count; i++) {
            particles.push({
              x: x + (Math.random() - 0.5) * 14, y: y - 2,
              vx: (Math.random() - 0.5) * 70, vy: -12 - Math.random() * 36,
              life: 0, maxLife: 0.36 + Math.random() * 0.3,
              size: 2.2 + Math.random() * 3.8, color: color, kind: "dust", g: -10
            });
          }
        }

        function spawnRipple(x, y, maxR, color, spikes) {
          ripples.push({
            x: x, y: y, maxR: maxR, color: color,
            spikes: spikes || 0, life: 0, maxLife: 0.42
          });
        }

        function updateParticles(dt) {
          for (var i = particles.length - 1; i >= 0; i--) {
            var p = particles[i];
            p.life += dt;
            if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
            p.vy += p.g * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.kind === "chip") p.rot += p.vrot * dt;
          }
          if (particles.length > 220) particles.splice(0, particles.length - 220);
          for (var j = ripples.length - 1; j >= 0; j--) {
            ripples[j].life += dt;
            if (ripples[j].life >= ripples[j].maxLife) ripples.splice(j, 1);
          }
        }

        function drawParticles() {
          for (var i = 0; i < particles.length; i++) {
            var p = particles[i];
            var alpha = clamp(1 - p.life / p.maxLife, 0, 1);
            ctx.save();
            ctx.globalAlpha = alpha * (p.kind === "dust" ? 0.42 : 0.95);
            if (p.kind === "spark") {
              ctx.strokeStyle = p.color;
              ctx.lineWidth = Math.max(1.1, p.size * 0.65);
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p.x - p.vx * 0.036, p.y - p.vy * 0.036);
              ctx.stroke();
            } else if (p.kind === "chip") {
              ctx.translate(p.x, p.y);
              ctx.rotate(p.rot);
              ctx.strokeStyle = p.color;
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.moveTo(-p.size, p.size * 0.5);
              ctx.lineTo(0, -p.size * 0.75);
              ctx.lineTo(p.size, p.size * 0.45);
              ctx.closePath();
              ctx.stroke();
            } else if (p.kind === "dot") {
              ctx.fillStyle = p.color;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size * (0.55 + 0.45 * alpha), 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.strokeStyle = p.color;
              ctx.lineWidth = 1.25;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size * (1 + (1 - alpha) * 1.25), 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
          }

          for (var j = 0; j < ripples.length; j++) {
            var r = ripples[j];
            var k = r.life / r.maxLife;
            var rad = r.maxR * easeOutCubic(k);
            ctx.save();
            ctx.globalAlpha = (1 - k) * 0.92;
            ctx.strokeStyle = r.color;
            ctx.lineWidth = 2.0 * (1 - k * 0.5);
            ctx.beginPath();
            ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
            ctx.stroke();
            if (r.spikes > 0) {
              for (var s = 0; s < r.spikes; s++) {
                var ang = (s / r.spikes) * Math.PI * 2 + 0.25;
                ctx.beginPath();
                ctx.moveTo(r.x + Math.cos(ang) * rad * 0.68, r.y + Math.sin(ang) * rad * 0.68);
                ctx.lineTo(r.x + Math.cos(ang) * rad * 1.48, r.y + Math.sin(ang) * rad * 1.48);
                ctx.stroke();
              }
            }
            ctx.restore();
          }
        }

        // ---- Articulated 2-Bone IK Line Human Renderer (supports bodySpin for flying knockback!) ----
        function drawHuman(opts, pal, t) {
          var s = layout.charScale * (opts.scale || 1);
          var x = opts.x;
          var y = opts.y;
          var dir = opts.dir == null ? 1 : opts.dir;
          var col = opts.color || pal.ink;
          var acc = opts.accent || pal.accent;
          var lw = Math.max(1.45, 2.0 * s);
          var alpha = opts.alpha == null ? 1 : clamp(opts.alpha, 0, 1);
          if (alpha <= 0.02) return null;

          // Grounded contact shadow stays on surface below even when tumbling mid-air!
          if (opts.shadow !== false) {
            ctx.save();
            ctx.globalAlpha = alpha * (pal.isLight ? 0.14 : 0.28);
            ctx.fillStyle = pal.isLight ? "#0d1522" : "#000000";
            var sy = opts.shadowY != null ? opts.shadowY : y;
            var lift = Math.max(0, sy - y);
            var shW = clamp(9.5 * s - lift * 0.08, 3.5 * s, 10.5 * s);
            ctx.beginPath();
            ctx.ellipse(x, sy + 1, shW, 2.0 * s, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          var bodySpin = opts.bodySpin || 0;
          var pivotY = y - 18 * s;
          ctx.save();
          if (bodySpin !== 0) {
            ctx.translate(x, pivotY);
            ctx.rotate(bodySpin);
            ctx.translate(-x, -pivotY);
          }

          var thigh = 10.4 * s;
          var shin = 10.4 * s;
          var torsoLen = 14.2 * s;
          var uArm = 8.3 * s;
          var lArm = 8.3 * s;
          var headR = 5.0 * s;

          var hipOffsetY = (opts.hipY != null ? opts.hipY : -19.2) * s;
          var lean = (opts.lean || 0) * dir;
          var hipX = x + (opts.hipX || 0) * s * dir;
          var hipY = y + hipOffsetY;
          var shoulderX = hipX + Math.sin(lean) * torsoLen;
          var shoulderY = hipY - Math.cos(lean) * torsoLen;
          var headX = shoulderX + Math.sin(lean * 1.12) * (headR + 3.1 * s);
          var headY = shoulderY - Math.cos(lean * 1.12) * (headR + 3.1 * s);

          var lfX = x + (opts.lf ? opts.lf[0] : -5.2) * s * dir;
          var lfY = y + (opts.lf ? opts.lf[1] : 0) * s;
          var rfX = x + (opts.rf ? opts.rf[0] : 5.2) * s * dir;
          var rfY = y + (opts.rf ? opts.rf[1] : 0) * s;
          var lhX = shoulderX + (opts.lh ? opts.lh[0] : -8.5) * s * dir;
          var lhY = shoulderY + (opts.lh ? opts.lh[1] : 8.5) * s;
          var rhX = shoulderX + (opts.rh ? opts.rh[0] : 9.5) * s * dir;
          var rhY = shoulderY + (opts.rh ? opts.rh[1] : 7.5) * s;

          var legBend = opts.legBend != null ? opts.legBend : dir;
          var armBend = opts.armBend != null ? opts.armBend : -dir;
          var ll = solveIK(hipX, hipY, lfX, lfY, thigh, shin, -legBend);
          var rl = solveIK(hipX, hipY, rfX, rfY, thigh, shin, -legBend);
          var la = solveIK(shoulderX, shoulderY, lhX, lhY, uArm, lArm, armBend);
          var ra = solveIK(shoulderX, shoulderY, rhX, rhY, uArm, lArm, armBend);

          ctx.globalAlpha = alpha;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";

          // Crisp bg halo stroke keeps limbs crystal clear over blocks & letters
          ctx.strokeStyle = pal.bg;
          ctx.lineWidth = lw + 2.8 * s;
          ctx.beginPath();
          ctx.moveTo(hipX, hipY); ctx.lineTo(ll.jx, ll.jy); ctx.lineTo(ll.ex, ll.ey);
          ctx.moveTo(hipX, hipY); ctx.lineTo(rl.jx, rl.jy); ctx.lineTo(rl.ex, rl.ey);
          ctx.moveTo(hipX, hipY); ctx.lineTo(shoulderX, shoulderY);
          ctx.moveTo(shoulderX, shoulderY); ctx.lineTo(la.jx, la.jy); ctx.lineTo(la.ex, la.ey);
          ctx.moveTo(shoulderX, shoulderY); ctx.lineTo(ra.jx, ra.jy); ctx.lineTo(ra.ex, ra.ey);
          ctx.stroke();

          // Back limbs
          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          ctx.globalAlpha = alpha * 0.76;
          ctx.beginPath();
          ctx.moveTo(hipX, hipY); ctx.lineTo(ll.jx, ll.jy); ctx.lineTo(ll.ex, ll.ey);
          ctx.moveTo(shoulderX, shoulderY); ctx.lineTo(la.jx, la.jy); ctx.lineTo(la.ex, la.ey);
          ctx.stroke();

          // Torso + front limbs
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.moveTo(hipX, hipY); ctx.lineTo(shoulderX, shoulderY);
          ctx.moveTo(hipX, hipY); ctx.lineTo(rl.jx, rl.jy); ctx.lineTo(rl.ex, rl.ey);
          ctx.moveTo(shoulderX, shoulderY); ctx.lineTo(ra.jx, ra.jy); ctx.lineTo(ra.ex, ra.ey);
          ctx.stroke();

          // Head
          ctx.fillStyle = pal.bg;
          ctx.beginPath();
          ctx.arc(headX, headY, headR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Eyes + angry brow or dizzy swirl stars when knocked down!
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(headX + dir * headR * 0.34, headY - headR * 0.06, Math.max(0.8, 0.92 * s), 0, Math.PI * 2);
          ctx.fill();
          if (opts.angry) {
            ctx.strokeStyle = acc;
            ctx.lineWidth = Math.max(1.2, 1.45 * s);
            ctx.beginPath();
            ctx.moveTo(headX + dir * headR * 0.06, headY - headR * 0.44);
            ctx.lineTo(headX + dir * headR * 0.74, headY - headR * 0.22);
            ctx.stroke();
          }

          // Orbiting dizzy stars when knocked down after flying kick!
          if (opts.dizzy) {
            for (var ds = 0; ds < 3; ds++) {
              var da = t * 8 + (ds * Math.PI * 2) / 3;
              var dx = headX + Math.cos(da) * 9 * s;
              var dy = headY - headR - 4 * s + Math.sin(da) * 2.5 * s;
              ctx.fillStyle = pal.accent;
              ctx.beginPath();
              ctx.arc(dx, dy, 1.4 * s, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Headgear
          if (opts.hat === "hardhat") {
            ctx.strokeStyle = acc;
            ctx.fillStyle = pal.bg;
            ctx.lineWidth = lw;
            ctx.beginPath();
            ctx.arc(headX, headY - headR * 0.25, headR * 1.06, Math.PI, 0, false);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(headX - headR * 1.12, headY - headR * 0.25);
            ctx.lineTo(headX + dir * headR * 1.48, headY - headR * 0.25);
            ctx.stroke();
          } else if (opts.hat === "visor") {
            ctx.strokeStyle = acc;
            ctx.lineWidth = lw * 1.15;
            ctx.beginPath();
            ctx.moveTo(headX + dir * headR * 0.1, headY - headR * 0.14);
            ctx.lineTo(headX + dir * headR * 1.18, headY - headR * 0.14);
            ctx.stroke();
          } else if (opts.hat === "cap") {
            ctx.strokeStyle = acc;
            ctx.lineWidth = lw;
            ctx.beginPath();
            ctx.arc(headX, headY - headR * 0.2, headR * 1.02, Math.PI, 0, false);
            ctx.moveTo(headX, headY - headR * 0.2);
            ctx.lineTo(headX + dir * headR * 1.56, headY - headR * 0.12);
            ctx.stroke();
          } else if (opts.hat === "bandana") {
            ctx.strokeStyle = acc;
            ctx.lineWidth = Math.max(1.7, 2.1 * s);
            var bw = Math.sin(t * 14 + x * 0.08) * 3.1 * s;
            ctx.beginPath();
            ctx.moveTo(headX - headR * 0.92, headY - headR * 0.28);
            ctx.lineTo(headX + headR * 0.92, headY - headR * 0.28);
            ctx.moveTo(headX - dir * headR * 0.92, headY - headR * 0.28);
            ctx.quadraticCurveTo(
              headX - dir * (headR + 7 * s),
              headY - headR * 0.3 + bw,
              headX - dir * (headR + 13 * s),
              headY + 1.2 * s - bw * 0.5
            );
            ctx.stroke();
          }

          var toolTip = null;
          if (opts.tool) {
            toolTip = drawTool(opts.tool, {
              rx: ra.ex, ry: ra.ey,
              dir: dir, s: s, lw: lw, col: col, acc: acc, pal: pal, t: t,
              toolAngle: opts.toolAngle || 0,
              active: opts.toolActive !== false
            });
          }

          ctx.restore();
          return { rx: ra.ex, ry: ra.ey, hx: headX, hy: headY, tip: toolTip };
        }

        function drawTool(kind, g) {
          var s = g.s, d = g.dir, lw = g.lw, col = g.col, acc = g.acc;
          var ang = g.toolAngle * d;
          ctx.save();
          ctx.translate(g.rx, g.ry);
          ctx.rotate(ang);
          var lx = 0, ly = 0;

          if (kind === "hammer") {
            ctx.strokeStyle = col;
            ctx.lineWidth = lw * 0.88;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d * 9.5 * s, -11.5 * s); ctx.stroke();
            ctx.strokeStyle = acc;
            ctx.lineWidth = Math.max(2, 3.2 * s);
            ctx.beginPath(); ctx.moveTo(d * 5.2 * s, -14 * s); ctx.lineTo(d * 13.8 * s, -9 * s); ctx.stroke();
            lx = d * 10 * s; ly = -12 * s;
          } else if (kind === "saw") {
            ctx.strokeStyle = col;
            ctx.lineWidth = lw * 0.88;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d * 9.5 * s, 0); ctx.stroke();
            var r = 6.6 * s;
            var spin = g.active ? g.t * 32 : g.t * 2;
            ctx.save();
            ctx.translate(d * 12.5 * s, 0);
            ctx.rotate(spin);
            ctx.strokeStyle = acc;
            ctx.lineWidth = Math.max(1.3, 1.65 * s);
            ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2); ctx.stroke();
            for (var k = 0; k < 8; k++) {
              var ka = (k / 8) * Math.PI * 2;
              ctx.beginPath();
              ctx.moveTo(Math.cos(ka) * r * 0.72, Math.sin(ka) * r * 0.72);
              ctx.lineTo(Math.cos(ka + 0.14) * r * 1.16, Math.sin(ka + 0.14) * r * 1.16);
              ctx.stroke();
            }
            ctx.restore();
            lx = d * 13 * s; ly = 0;
          } else if (kind === "cutter") {
            ctx.strokeStyle = col;
            ctx.lineWidth = lw * 0.9;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d * 10 * s, -1 * s); ctx.stroke();
            ctx.strokeStyle = acc;
            ctx.beginPath(); ctx.moveTo(d * 10 * s, -1 * s); ctx.lineTo(d * 15 * s, 0.5 * s); ctx.stroke();
            if (g.active) {
              ctx.fillStyle = g.pal.sparkHot;
              ctx.beginPath();
              ctx.arc(d * 15.5 * s, 0.6 * s, (2.2 + Math.sin(g.t * 48) * 1.0) * s, 0, Math.PI * 2);
              ctx.fill();
            }
            lx = d * 15.5 * s; ly = 0.6 * s;
          } else if (kind === "torch") {
            ctx.strokeStyle = col;
            ctx.lineWidth = lw;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d * 10 * s, -2 * s); ctx.stroke();
            ctx.strokeStyle = acc;
            ctx.lineWidth = lw * 0.9;
            ctx.beginPath(); ctx.moveTo(d * 10 * s, -2 * s); ctx.lineTo(d * 14.5 * s, -0.5 * s); ctx.stroke();
            if (g.active) {
              ctx.fillStyle = g.pal.sparkHot;
              ctx.beginPath();
              ctx.arc(d * 15.2 * s, -0.3 * s, (2.8 + Math.sin(g.t * 52) * 1.2) * s, 0, Math.PI * 2);
              ctx.fill();
            }
            lx = d * 15.2 * s; ly = -0.3 * s;
          } else if (kind === "roller") {
            ctx.strokeStyle = col;
            ctx.lineWidth = lw * 0.85;
            ctx.beginPath();
            ctx.moveTo(-d * 2 * s, 2 * s);
            ctx.lineTo(d * 17 * s, -11 * s);
            ctx.lineTo(d * 19.5 * s, -9.5 * s);
            ctx.stroke();
            ctx.fillStyle = acc;
            ctx.beginPath();
            ctx.roundRect(d * 17 * s - 2.6 * s, -15 * s, 5.2 * s, 10.5 * s, 2 * s);
            ctx.fill();
            lx = d * 17 * s; ly = -10 * s;
          } else if (kind === "brush") {
            ctx.strokeStyle = col;
            ctx.lineWidth = lw * 0.85;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d * 11 * s, -6 * s); ctx.stroke();
            ctx.fillStyle = acc;
            ctx.beginPath();
            ctx.moveTo(d * 10.5 * s, -6.5 * s);
            ctx.lineTo(d * 16.5 * s, -9.5 * s);
            ctx.lineTo(d * 15.2 * s, -4.2 * s);
            ctx.closePath();
            ctx.fill();
            lx = d * 15.5 * s; ly = -7 * s;
          } else if (kind === "wrench") {
            ctx.strokeStyle = col;
            ctx.lineWidth = lw * 0.9;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d * 11 * s, -8 * s); ctx.stroke();
            ctx.strokeStyle = acc;
            ctx.beginPath(); ctx.arc(d * 12 * s, -9 * s, 3.2 * s, 0.4, Math.PI * 1.7); ctx.stroke();
            lx = d * 12 * s; ly = -9 * s;
          } else if (kind === "clipboard") {
            ctx.fillStyle = g.pal.bg;
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.roundRect(d * 2 * s - 4 * s, -7 * s, 8 * s, 10.5 * s, 1 * s);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = acc;
            ctx.beginPath();
            ctx.moveTo(d * 2 * s - 2 * s, -3 * s); ctx.lineTo(d * 2 * s + 2 * s, -3 * s);
            ctx.moveTo(d * 2 * s - 2 * s, 0); ctx.lineTo(d * 2 * s + 1.5 * s, 0);
            ctx.stroke();
          } else if (kind === "broom") {
            ctx.strokeStyle = col;
            ctx.lineWidth = lw * 0.88;
            ctx.beginPath(); ctx.moveTo(-d * 8 * s, -17 * s); ctx.lineTo(d * 9.5 * s, 12 * s); ctx.stroke();
            ctx.strokeStyle = acc;
            ctx.lineWidth = Math.max(1.8, 2.2 * s);
            ctx.beginPath();
            ctx.moveTo(d * 4 * s, 14.5 * s);
            ctx.lineTo(d * 15.5 * s, 8.5 * s);
            for (var b = 0; b <= 4; b++) {
              var bx = lerp(d * 4 * s, d * 15.5 * s, b / 4);
              var by = lerp(14.5 * s, 8.5 * s, b / 4);
              ctx.moveTo(bx, by);
              ctx.lineTo(bx + d * 2.4 * s, by + 6.2 * s);
            }
            ctx.stroke();
          }

          ctx.restore();
          var ca = Math.cos(ang), sa = Math.sin(ang);
          return { x: g.rx + lx * ca - ly * sa, y: g.ry + lx * sa + ly * ca };
        }

        function walkStride(phase, amp) {
          amp = amp == null ? 7.5 : amp;
          return {
            lf: [Math.sin(phase) * amp, -Math.max(0, Math.cos(phase)) * 5.2],
            rf: [Math.sin(phase + Math.PI) * amp, -Math.max(0, Math.cos(phase + Math.PI)) * 5.2],
            hipY: -18.6 + Math.abs(Math.sin(phase)) * -2.0
          };
        }

        // Classic side-mounted lattice jib crane (previous style, mirrored cleanly for left & right sides!)
        function drawSideCrane(towerX, hookX, hookY, reachDir, alpha, pal) {
          if (alpha <= 0.02) return;
          var s = layout.charScale;
          var baseY = layout.baselineY;
          var topY = baseY - layout.capHeight - 52 * s;
          var clampedHookX = reachDir === 1
            ? Math.max(towerX + 12 * s, hookX)
            : Math.min(towerX - 12 * s, hookX);

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = pal.muted;
          ctx.lineWidth = Math.max(1.2, 1.45 * s);
          ctx.lineCap = "round";

          // Vertical lattice mast
          ctx.beginPath();
          ctx.moveTo(towerX - 5.5 * s, baseY); ctx.lineTo(towerX - 5.5 * s, topY);
          ctx.moveTo(towerX + 5.5 * s, baseY); ctx.lineTo(towerX + 5.5 * s, topY);
          for (var y = baseY; y > topY + 9 * s; y -= 13 * s) {
            ctx.moveTo(towerX - 5.5 * s, y); ctx.lineTo(towerX + 5.5 * s, y - 13 * s);
            ctx.moveTo(towerX + 5.5 * s, y); ctx.lineTo(towerX - 5.5 * s, y - 13 * s);
          }
          // Counterweight tail + horizontal jib reaching toward clampedHookX
          ctx.moveTo(towerX - reachDir * 18 * s, topY);
          ctx.lineTo(clampedHookX + reachDir * 6 * s, topY);
          // Apex & guy wires
          ctx.moveTo(towerX, topY - 12 * s); ctx.lineTo(towerX, topY);
          ctx.moveTo(towerX, topY - 12 * s); ctx.lineTo(towerX - reachDir * 14 * s, topY);
          ctx.moveTo(towerX, topY - 12 * s); ctx.lineTo(towerX + (clampedHookX - towerX) * 0.45, topY);
          ctx.stroke();

          // Small counterweight block on tail
          ctx.fillStyle = pal.muted;
          ctx.fillRect(
            reachDir === 1 ? towerX - 19 * s : towerX + 12 * s,
            topY + 1 * s,
            7 * s,
            5 * s
          );

          // Trolley carriage + dashed amber hoist rope + hook
          ctx.fillStyle = pal.accent;
          ctx.strokeStyle = pal.accent;
          ctx.beginPath();
          ctx.roundRect(clampedHookX - 4.5 * s, topY - 3 * s, 9 * s, 5.5 * s, 1.5 * s);
          ctx.fill();

          ctx.setLineDash([3 * s, 3 * s]);
          ctx.beginPath();
          ctx.moveTo(clampedHookX, topY + 2.5 * s);
          ctx.lineTo(clampedHookX, hookY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineWidth = Math.max(1.4, 1.8 * s);
          ctx.beginPath();
          ctx.arc(clampedHookX, hookY, 2.7 * s, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        function drawBucket(x, baseY, pal, alpha) {
          if (alpha <= 0.02) return;
          var s = layout.charScale;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(x, baseY);
          ctx.strokeStyle = pal.muted;
          ctx.fillStyle = pal.bg;
          ctx.lineWidth = Math.max(1.2, 1.45 * s);
          ctx.beginPath();
          ctx.moveTo(-5.8 * s, -11.5 * s); ctx.lineTo(-4.6 * s, 0);
          ctx.lineTo(4.6 * s, 0); ctx.lineTo(5.8 * s, -11.5 * s);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = Math.max(1.8, 2.2 * s);
          ctx.beginPath();
          ctx.moveTo(-5.8 * s, -11 * s); ctx.lineTo(5.8 * s, -11 * s);
          ctx.moveTo(2.8 * s, -11 * s); ctx.lineTo(2.8 * s, -5 * s);
          ctx.stroke();
          ctx.restore();
        }

        // Reusable dramatic mid-work fight renderer:
        // clash (0..0.38) -> windup & BIG KICK (0.38..0.52) -> far knockback flight (0.52..0.76) -> dizzy & scramble back (0.76..1.0)
        // kickerSide = +1 (left kicks right fighter far right), -1 (right kicks left fighter far left)
        function drawEpicKickFight(opts) {
          var p = opts.p; // 0..1 within fight window
          var s = layout.charScale;
          var topY = layout.baselineY - layout.capHeight;
          var baseY = layout.baselineY;
          var pal = opts.pal;
          var t = opts.t;
          var centerX = opts.centerX;
          var kickerSide = opts.kickerSide; // +1 left kicks right; -1 right kicks left
          var farEdgeX = kickerSide === 1
            ? Math.min(layout.width - 22 * s, layout.startX + layout.totalW + 46 * s)
            : Math.max(22 * s, layout.startX - 46 * s);

          var lx, ly = topY, rx, ry = topY;
          var lDir = 1, rDir = -1;
          var lSpin = 0, rSpin = 0;
          var lDizzy = false, rDizzy = false;
          var lPose, rPose;
          var lToolA = -0.35, rToolA = -0.35;

          if (p < 0.36) {
            // Prolonged tool clash & sparring back-and-forth!
            var cp = p / 0.36;
            var sw = Math.sin(cp * Math.PI * 5);
            var hop = Math.abs(Math.sin(cp * Math.PI * 2)) * 12 * s;
            lx = centerX - 20 * s + sw * 4 * s;
            rx = centerX + 20 * s + sw * 4 * s;
            ly = topY - hop * 0.6;
            ry = topY - hop * 0.4;
            lPose = { lf: [-6, 0], rf: [7, -2], lh: [-6, 3], rh: [12, -8 + sw * 5], hipY: -18 };
            rPose = { lf: [-7, -2], rf: [6, 0], lh: [-6, 3], rh: [12, -8 - sw * 5], hipY: -18 };
            lToolA = -0.4 + sw * 0.6;
            rToolA = -0.45 - sw * 0.6;
            if (shouldSpawn(opts.key + "_clash", 0.28, t)) {
              spawnRipple(centerX, topY - 12 * s, 18 * s, pal.accent, 6);
              spawnSparks(centerX, topY - 12 * s, 7, pal.sparkHot, 55, 145, Math.PI * 2, 0, 240);
            }
          } else if (p < 0.52) {
            // Dramatic wind-up & HUGE FLYING KICK!
            var kp = (p - 0.36) / 0.16;
            var thrust = easeOutCubic(kp);
            if (kickerSide === 1) {
              lx = centerX - 16 * s + thrust * 9 * s;
              rx = centerX + 18 * s;
              ly = topY - Math.sin(kp * Math.PI) * 14 * s;
              lPose = { lf: [-8, 1], rf: [18 * thrust + 4, -14 * thrust - 4], lh: [-9, -3], rh: [10, -1], hipY: -17.5 };
              rPose = { lf: [-6, 0], rf: [6, 0], lh: [-8, -2], rh: [8, 2], hipY: -18 };
            } else {
              rx = centerX + 16 * s - thrust * 9 * s;
              lx = centerX - 18 * s;
              ry = topY - Math.sin(kp * Math.PI) * 14 * s;
              rPose = { lf: [-8, 1], rf: [18 * thrust + 4, -14 * thrust - 4], lh: [-9, -3], rh: [10, -1], hipY: -17.5 };
              lPose = { lf: [-6, 0], rf: [6, 0], lh: [-8, -2], rh: [8, 2], hipY: -18 };
            }
            if (kp > 0.55 && shouldSpawn(opts.key + "_kick", 1.5, t)) {
              spawnRipple(centerX + kickerSide * 4 * s, topY - 14 * s, 30 * s, pal.crackRed, 10);
              spawnSparks(centerX + kickerSide * 4 * s, topY - 14 * s, 16, pal.sparkHot, 80, 220, Math.PI * 2, 0, 210);
              spawnSparks(centerX + kickerSide * 4 * s, topY - 14 * s, 10, pal.accent, 60, 175, Math.PI * 2, 0, 240);
              if (opts.onKickImpact) opts.onKickImpact(centerX, topY - 14 * s);
            }
          } else if (p < 0.78) {
            // Victim ROCKETS FAR AWAY spinning wildly through the air & crashes into the edge!
            var fp = (p - 0.52) / 0.26;
            var flyEase = easeOutCubic(fp);
            var flyArc = Math.sin(fp * Math.PI);
            if (kickerSide === 1) {
              lx = centerX - 10 * s;
              lPose = { lf: [-6, 0], rf: [9, -2], lh: [-8, 4], rh: [11, -3], hipY: -18.5 };
              rx = lerp(centerX + 18 * s, farEdgeX, flyEase);
              ry = lerp(topY, baseY, fp) - flyArc * 46 * s;
              rSpin = fp * Math.PI * 3.5;
              rDizzy = fp > 0.75;
              rPose = { lf: [-10, -8], rf: [12, -10], lh: [-12, -8], rh: [12, -9], hipY: -17 };
            } else {
              rx = centerX + 10 * s;
              rPose = { lf: [-6, 0], rf: [9, -2], lh: [-8, 4], rh: [11, -3], hipY: -18.5 };
              lx = lerp(centerX - 18 * s, farEdgeX, flyEase);
              ly = lerp(topY, baseY, fp) - flyArc * 46 * s;
              lSpin = -fp * Math.PI * 3.5;
              lDizzy = fp > 0.75;
              lPose = { lf: [-10, -8], rf: [12, -10], lh: [-12, -8], rh: [12, -9], hipY: -17 };
            }
            if (fp > 0.88 && shouldSpawn(opts.key + "_crash", 1.5, t)) {
              spawnDust(farEdgeX, baseY, 7, pal.muted);
              spawnSparks(farEdgeX, baseY - 4, 8, pal.accent, 40, 120, Math.PI, -Math.PI * 0.5, 220);
            }
          } else {
            // Dizzy pause at the far edge, then scrambles briskly back toward the center to fix damage!
            var rp = (p - 0.78) / 0.22;
            var runEase = easeInOutCubic(rp);
            var st = walkStride(t * 16, 9);
            if (kickerSide === 1) {
              lx = centerX - 14 * s;
              lPose = { lf: [-5, 0], rf: [6, 0], lh: [-7, 4], rh: [10, 2], hipY: -18.5 };
              rx = lerp(farEdgeX, opts.returnRightX, runEase);
              ry = baseY;
              rDizzy = rp < 0.35;
              rPose = rp < 0.3 ? { lf: [-6, 0], rf: [6, 0], lh: [-8, 2], rh: [8, 2], hipY: -15 } : st;
            } else {
              rx = centerX + 14 * s;
              rPose = { lf: [-5, 0], rf: [6, 0], lh: [-7, 4], rh: [10, 2], hipY: -18.5 };
              lx = lerp(farEdgeX, opts.returnLeftX, runEase);
              ly = baseY;
              lDizzy = rp < 0.35;
              lPose = rp < 0.3 ? { lf: [-6, 0], rf: [6, 0], lh: [-8, 2], rh: [8, 2], hipY: -15 } : st;
              lDir = 1;
            }
          }

          drawHuman({
            x: lx, y: ly, shadowY: ly <= topY + 2 ? topY : baseY, dir: lDir,
            hat: opts.leftHat, angry: !lDizzy, dizzy: lDizzy, bodySpin: lSpin,
            lean: lSpin ? 0 : 0.24, lf: lPose.lf, rf: lPose.rf, lh: lPose.lh, rh: lPose.rh,
            hipY: lPose.hipY, tool: opts.leftTool, toolActive: false, toolAngle: lToolA
          }, pal, t);

          drawHuman({
            x: rx, y: ry, shadowY: ry <= topY + 2 ? topY : baseY, dir: rDir,
            hat: opts.rightHat, angry: !rDizzy, dizzy: rDizzy, bodySpin: rSpin,
            lean: rSpin ? 0 : 0.24, lf: rPose.lf, rf: rPose.rf, lh: rPose.lh, rh: rPose.rh,
            hipY: rPose.hipY, tool: opts.rightTool, toolActive: false, toolAngle: rToolA
          }, pal, t);
        }

        // Fight #2 (during Welding): Dramatic GRAPPLE, OVERHEAD LIFT & FAR THROW SLAM!
        // Totally distinct from the flying kick in Fight #1!
        // clash (0..0.32) -> grab & hoist overhead (0.32..0.52) -> HUGE THROW ARC far left (0.52..0.76) -> ground slam bounce & run back (0.76..1.0)
        function drawOverheadThrowFight(opts) {
          var p = opts.p;
          var s = layout.charScale;
          var topY = layout.baselineY - layout.capHeight;
          var baseY = layout.baselineY;
          var pal = opts.pal;
          var t = opts.t;
          var centerX = opts.centerX;
          var farLeftX = Math.max(22 * s, layout.startX - 46 * s);

          var lx, ly = topY, rx, ry = topY;
          var lDir = 1, rDir = -1;
          var lSpin = 0, lDizzy = false;
          var lPose, rPose;
          var lToolA = -0.35, rToolA = -0.35;
          var rLean = 0.22;

          if (p < 0.32) {
            // Fierce close-quarters wrench-vs-torch sparring
            var cp = p / 0.32;
            var sw = Math.sin(cp * Math.PI * 4);
            lx = centerX - 18 * s + sw * 3 * s;
            rx = centerX + 18 * s + sw * 3 * s;
            lPose = { lf: [-6, 0], rf: [7, -2], lh: [-6, 3], rh: [12, -8 + sw * 5], hipY: -18 };
            rPose = { lf: [-7, -2], rf: [6, 0], lh: [-6, 3], rh: [12, -8 - sw * 5], hipY: -18 };
            lToolA = -0.45 + sw * 0.55;
            rToolA = -0.4 - sw * 0.55;
            if (shouldSpawn(opts.key + "_clash", 0.28, t)) {
              spawnRipple(centerX, topY - 12 * s, 18 * s, pal.accent, 6);
              spawnSparks(centerX, topY - 12 * s, 7, pal.sparkHot, 55, 145, Math.PI * 2, 0, 240);
            }
          } else if (p < 0.52) {
            // Right welder grabs left welder and HOISTS THEM HIGH OVERHEAD!
            var gp = (p - 0.32) / 0.2;
            var lift = easeOutCubic(gp);
            rx = centerX + 6 * s;
            rLean = lerp(0.24, -0.22, lift);
            rPose = { lf: [-8, 0], rf: [8, 0], lh: [-8, -12 * lift - 2], rh: [8, -13 * lift - 2], hipY: -17.5 };
            rToolA = -1.2;
            lx = lerp(centerX - 16 * s, rx + 2 * s, lift);
            ly = topY - lift * 36 * s;
            lSpin = lerp(0, Math.PI * 0.52, lift);
            lPose = { lf: [-8, -5], rf: [9, -9], lh: [-10, -5], rh: [10, -8], hipY: -17 };
          } else if (p < 0.76) {
            // Hurls left welder in a MASSIVE HIGH ARC all the way far left!
            var tp = (p - 0.52) / 0.24;
            var throwEase = easeOutCubic(tp);
            var throwArc = Math.sin(tp * Math.PI);
            rx = centerX + 6 * s;
            rLean = lerp(-0.22, 0.34, clamp(tp * 2.5, 0, 1));
            rPose = { lf: [-9, 0], rf: [9, 0], lh: [11, -7], rh: [14, -4], hipY: -18 };
            rToolA = -0.35;
            lx = lerp(centerX + 8 * s, farLeftX, throwEase);
            ly = lerp(topY - 36 * s, baseY, tp * tp) - throwArc * 38 * s;
            lSpin = Math.PI * 0.52 - tp * Math.PI * 2.8;
            lDizzy = tp > 0.74;
            lPose = { lf: [-10, -9], rf: [12, -10], lh: [-12, -8], rh: [12, -9], hipY: -17 };
            if (tp > 0.86 && shouldSpawn(opts.key + "_slam", 1.5, t)) {
              spawnRipple(farLeftX + 18 * s, baseY - 6 * s, 36 * s, pal.crackRed, 10);
              spawnDust(farLeftX + 10 * s, baseY, 10, pal.muted);
              spawnSparks(farLeftX + 14 * s, baseY - 4 * s, 14, pal.sparkHot, 65, 190, Math.PI, -Math.PI * 0.5, 220);
              if (opts.onSlamImpact) opts.onSlamImpact();
            }
          } else {
            // Dizzy shake-off at the far left edge, then dashes right back to re-weld!
            var rp = (p - 0.76) / 0.24;
            var st = walkStride(t * 16, 9);
            rx = centerX + 12 * s;
            rPose = { lf: [-5, 0], rf: [6, 0], lh: [-7, 4], rh: [10, 2], hipY: -18.5 };
            lx = lerp(farLeftX, opts.returnLeftX, easeInOutCubic(rp));
            ly = baseY;
            lDizzy = rp < 0.36;
            lPose = rp < 0.3 ? { lf: [-6, 0], rf: [6, 0], lh: [-8, 2], rh: [8, 2], hipY: -14.5 } : st;
          }

          drawHuman({
            x: rx, y: ry, shadowY: ry <= topY + 2 ? topY : baseY, dir: rDir,
            hat: opts.rightHat, angry: true, lean: rLean,
            lf: rPose.lf, rf: rPose.rf, lh: rPose.lh, rh: rPose.rh,
            hipY: rPose.hipY, tool: opts.rightTool, toolActive: false, toolAngle: rToolA
          }, pal, t);

          drawHuman({
            x: lx, y: ly, shadowY: ly <= topY + 2 ? topY : baseY, dir: lDir,
            hat: opts.leftHat, angry: !lDizzy, dizzy: lDizzy, bodySpin: lSpin,
            lean: lSpin ? 0 : 0.24, lf: lPose.lf, rf: lPose.rf, lh: lPose.lh, rh: lPose.rh,
            hipY: lPose.hipY, tool: opts.leftTool, toolActive: false, toolAngle: lToolA
          }, pal, t);
        }

        // ---- State & Controller ----
        var activeMode = "auto";
        var clock = reducedMotion ? 29.8 : 0.15;
        var lastNow = performance.now();
        var shakeX = 0, shakeY = 0;

        window.ProjectsTitleAnim = {
          setMode: function (mode) {
            if (mode === "auto") {
              activeMode = "auto";
            } else if (ACTS[mode]) {
              activeMode = mode;
              clock = ACTS[mode].start + 0.05;
              particles.length = 0;
              ripples.length = 0;
            }
          },
          getMode: function () { return activeMode; },
          setTime: function (sec) {
            clock = ((sec % LOOP_DURATION) + LOOP_DURATION) % LOOP_DURATION;
            particles.length = 0;
            ripples.length = 0;
            renderFrame(0);
          }
        };

        function resetGlyphs() {
          for (var i = 0; i < layout.glyphs.length; i++) {
            var g = layout.glyphs[i];
            g.ox = 0; g.oy = 0; g.rot = 0; g.sx = 1; g.sy = 1;
            g.rawBlock = 0; g.cutReveal = 0; g.seamAlpha = 0;
            g.weldHeat = 0; g.metalFill = 0; g.paintReveal = 0;
            g.crackAlpha = 0; g.paintChip = 0;
          }
        }

        function drawGlyphs(pal) {
          var fs = layout.fontSize;
          var capH = layout.capHeight;
          var desc = layout.descent;
          ctx.save();
          ctx.font = "800 " + fs + "px " + layout.fontFamily;
          ctx.textBaseline = "alphabetic";
          ctx.textAlign = "left";

          for (var i = 0; i < layout.glyphs.length; i++) {
            var g = layout.glyphs[i];
            if (g.isSpace) continue;

            var cx = g.cx + g.ox;
            var cy = layout.baselineY + g.oy;
            var drawX = -g.w * 0.5;
            var topY = -capH - 3;
            var botY = desc + 3;
            var totalH = botY - topY;
            var paintCol = g.isAccent ? pal.accent : pal.ink;

            ctx.save();
            ctx.translate(cx, cy);
            if (g.rot !== 0) ctx.rotate(g.rot);
            if (g.sx !== 1 || g.sy !== 1) ctx.scale(g.sx, g.sy);

            // 1. Raw steel block with dashed target letter template inside
            if (g.rawBlock > 0.02) {
              ctx.save();
              ctx.globalAlpha = clamp(g.rawBlock, 0, 1);
              ctx.fillStyle = pal.steelFill;
              ctx.strokeStyle = pal.steelEdge;
              ctx.lineWidth = 1.15;
              ctx.beginPath();
              ctx.roundRect(drawX + 0.5, topY + 2, Math.max(4, g.w - 1), capH + 1, 2);
              ctx.fill();
              ctx.stroke();

              ctx.globalAlpha = clamp(g.rawBlock * 0.65, 0, 0.72);
              ctx.strokeStyle = g.isAccent ? pal.accent : pal.muted;
              ctx.lineWidth = Math.max(0.9, fs * 0.024);
              ctx.setLineDash([Math.max(2, fs * 0.075), Math.max(1.5, fs * 0.045)]);
              ctx.strokeText(g.ch, drawX, 0);
              ctx.setLineDash([]);
              ctx.restore();
            }

            // 2. Carved letter shape (revealed strictly by cutting tool)
            if (g.cutReveal > 0.01 && g.metalFill < 0.999) {
              ctx.save();
              ctx.beginPath();
              ctx.rect(drawX - 4, topY - 4, (g.w + 8) * g.cutReveal, totalH + 8);
              ctx.clip();
              ctx.fillStyle = pal.steelFill;
              ctx.fillText(g.ch, drawX, 0);
              ctx.strokeStyle = g.isAccent ? pal.accent : pal.rawCutMetal;
              ctx.lineWidth = Math.max(1.2, fs * 0.032);
              ctx.strokeText(g.ch, drawX, 0);
              ctx.restore();
            }

            // 3. Raw bare welded metal fill
            if (g.metalFill > 0.01 && g.paintReveal < 0.999) {
              ctx.save();
              ctx.globalAlpha = clamp(g.metalFill, 0, 1);
              ctx.fillStyle = pal.rawCutMetal;
              ctx.fillText(g.ch, drawX, 0);
              ctx.restore();
            }

            // 4. Final painted color (minus any scuff/chip damage caused by fight!)
            if (g.paintReveal > 0.01) {
              ctx.save();
              ctx.fillStyle = paintCol;
              if (g.paintReveal < 0.999) {
                ctx.beginPath();
                if (g.isAccent) {
                  var rw = (g.w + 8) * g.paintReveal;
                  ctx.rect(drawX + g.w + 4 - rw, topY - 6, rw, totalH + 12);
                } else {
                  ctx.rect(drawX - 4, topY - 6, (g.w + 8) * g.paintReveal, totalH + 12);
                }
                ctx.clip();
              }
              ctx.fillText(g.ch, drawX, 0);

              // Scuffed bare-metal diagonal gouge when paint gets damaged in fight!
              if (g.paintChip > 0.04) {
                ctx.globalAlpha = clamp(g.paintChip, 0, 0.9);
                ctx.strokeStyle = pal.rawCutMetal;
                ctx.lineWidth = Math.max(2.2, fs * 0.085);
                ctx.beginPath();
                ctx.moveTo(drawX, -capH * 0.72);
                ctx.lineTo(drawX + g.w, -capH * 0.25);
                ctx.stroke();
              }
              ctx.restore();
            }

            // 5. Open weld seam line across un-welded or fight-re-cracked letter joints
            if (g.seamAlpha > 0.02) {
              ctx.save();
              ctx.globalAlpha = clamp(g.seamAlpha, 0, 1);
              var seamY = -capH * 0.44;
              ctx.strokeStyle = pal.bg;
              ctx.lineWidth = Math.max(1.9, fs * 0.056);
              ctx.beginPath(); ctx.moveTo(drawX - 1, seamY); ctx.lineTo(drawX + g.w + 1, seamY); ctx.stroke();
              ctx.strokeStyle = g.weldHeat > 0.05 ? pal.weldGlow : pal.muted;
              ctx.lineWidth = Math.max(1.1, fs * 0.028);
              ctx.setLineDash(g.weldHeat > 0.05 ? [] : [2.5, 2.5]);
              ctx.beginPath(); ctx.moveTo(drawX, seamY); ctx.lineTo(drawX + g.w, seamY); ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();
            }

            // 6. Dramatic jagged impact crack caused by fighting!
            if (g.crackAlpha > 0.04) {
              ctx.save();
              ctx.globalAlpha = clamp(g.crackAlpha, 0, 1);
              ctx.strokeStyle = pal.crackRed;
              ctx.lineWidth = Math.max(1.3, fs * 0.036);
              ctx.beginPath();
              ctx.moveTo(-g.w * 0.16, -capH * 0.88);
              ctx.lineTo(g.w * 0.12, -capH * 0.56);
              ctx.lineTo(-g.w * 0.14, -capH * 0.34);
              ctx.lineTo(g.w * 0.18, -capH * 0.04);
              ctx.stroke();
              ctx.restore();
            }

            // Cooling weld bead glow
            if (g.weldHeat > 0.03 && g.seamAlpha <= 0.02) {
              ctx.save();
              ctx.globalAlpha = clamp(g.weldHeat, 0, 0.9);
              ctx.fillStyle = pal.weldGlow;
              ctx.beginPath();
              ctx.arc(0, -capH * 0.44, Math.max(1.5, fs * 0.052), 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            ctx.restore();
          }

          ctx.restore();
        }

        // ---- Main Scene Frame Renderer ----
        function renderFrame(dt) {
          var pal = readPalette();
          var w = layout.width;
          var h = layout.height;
          var baseY = layout.baselineY;
          var topY = baseY - layout.capHeight;
          var s = layout.charScale;
          var endX = layout.startX + layout.totalW;
          var ampG = layout.glyphs[Math.max(0, layout.ampIdx)] || layout.glyphs[0];
          var ampX = ampG ? ampG.cx : layout.startX + layout.totalW * 0.42;
          var invStartX = layout.glyphs[accentStartIdx] ? layout.glyphs[accentStartIdx].x : ampX + 20;

          shakeX = lerp(shakeX, 0, Math.min(1, dt * 14));
          shakeY = lerp(shakeY, 0, Math.min(1, dt * 14));

          ctx.save();
          ctx.setTransform(layout.dpr, 0, 0, layout.dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);
          ctx.translate(shakeX, shakeY);

          resetGlyphs();

          var guideAlpha = 0;
          var t = clock;

          // =================================================================
          // ACT 1: TWO SIDE CRANES PLACE EVERY BLOCK FROM MIDDLE OUTWARD!
          // Left crane works from '&' outward to 'P'; Right crane from 'i' outward to 's'!
          // =================================================================
          if (t < ACTS.place.end) {
            var lt = t;
            guideAlpha = 0.82;
            var leftSolids = [];
            var rightSolids = [];
            for (var si = 0; si < layout.solidIndices.length; si++) {
              var gi = layout.solidIndices[si];
              if (gi < accentStartIdx) leftSolids.push(gi);
              else rightSolids.push(gi);
            }
            // Reverse left array so left crane places FROM MIDDLE ('&') outward to 'P'!
            leftSolids.reverse();

            var dropSpan = 4.9;
            var lTowerX = Math.max(21 * s, layout.startX - 28 * s);
            var rTowerX = Math.min(w - 21 * s, endX + 28 * s);
            var craneAlpha = easeOutCubic(invLerp(0, 0.4, lt)) * (1 - easeInOutCubic(invLerp(5.25, 5.78, lt)));

            function driveSideCrane(list, towerX, reachDir, key) {
              var count = list.length;
              if (!count) return { hx: towerX + reachDir * 24 * s, hy: topY - 24 * s, moving: false, lp: 1, done: true };
              var slotDur = dropSpan / count;
              var activeIdx = Math.min(count - 1, Math.floor(lt / slotDur));
              var slotP = clamp((lt - activeIdx * slotDur) / slotDur, 0, 1);
              var hx = towerX + reachDir * 24 * s;
              var hy = topY - 24 * s;
              var middleX = reachDir === 1 ? ampX : invStartX;
              var moving = false;
              var lp = 1;
              var done = lt >= dropSpan + 0.08;

              for (var k = 0; k < count; k++) {
                var g = layout.glyphs[list[k]];
                if (k < activeIdx || done) {
                  g.rawBlock = 1;
                } else if (k === activeIdx) {
                  g.rawBlock = 1;
                  var prevX = k === 0 ? middleX : layout.glyphs[list[k - 1]].cx;
                  if (slotP < 0.44) {
                    var gx = lerp(prevX, g.cx, easeInOutCubic(slotP / 0.44));
                    g.ox = gx - g.cx;
                    g.oy = -layout.capHeight * 1.12 - 10 * s;
                    hx = gx;
                    hy = baseY + g.oy - layout.capHeight - 4 * s;
                    moving = true;
                    lp = 0;
                  } else {
                    lp = (slotP - 0.44) / 0.56;
                    g.ox = 0;
                    g.oy = lerp(-layout.capHeight * 1.12 - 10 * s, 0, easeOutBounce(lp));
                    hx = g.cx;
                    hy = baseY + g.oy - layout.capHeight - 4 * s;
                    moving = false;
                    if (lp > 0.72 && shouldSpawn(key + "_" + k, 1.0, t)) {
                      spawnDust(g.cx, baseY, 3, pal.muted);
                    }
                  }
                }
              }
              return { hx: hx, hy: hy, moving: moving, lp: lp, done: done };
            }

            var lHook = driveSideCrane(leftSolids, lTowerX, 1, "lc");
            var rHook = driveSideCrane(rightSolids, rTowerX, -1, "rc");
            drawSideCrane(lTowerX, lHook.hx, lHook.hy, 1, craneAlpha, pal);
            drawSideCrane(rTowerX, rHook.hx, rHook.hy, -1, craneAlpha, pal);

            // Both crew members move alongside their cranes and active letter blocks!
            var midX = (ampX + invStartX) * 0.5;
            var leftWorkerX = Math.max(lTowerX + 12 * s, Math.min(midX - 11 * s, lHook.hx + 16 * s));
            var rightWorkerX = Math.min(rTowerX - 12 * s, Math.max(midX + 11 * s, rHook.hx - 16 * s));

            // Left crew member (hardhat + hammer) walks beside left crane, guides block down, taps it level
            var lwStride = walkStride(lt * 11.5, 6.2);
            var lTap = lHook.done ? Math.sin(lt * 5) * 0.25 : Math.sin(lHook.lp * Math.PI * 3.5);
            drawHuman({
              x: leftWorkerX, y: baseY, dir: -1, hat: "hardhat",
              lean: lHook.moving ? 0.16 : 0.22,
              lf: lHook.moving ? lwStride.lf : [-5, 0],
              rf: lHook.moving ? lwStride.rf : [5, 0],
              lh: lHook.moving ? [6, -12 + Math.sin(lt * 14) * 2.5] : [-2, 6],
              rh: lHook.moving ? [8, -2] : [10, -5 + lTap * 6],
              hipY: lHook.moving ? lwStride.hipY : -18.5,
              tool: "hammer",
              toolAngle: lHook.moving ? -0.55 : (-0.15 + lTap * 0.52)
            }, pal, t);

            // Right crew member (cap + clipboard) walks beside right crane, signals lift, checks block alignment
            var rwStride = walkStride(lt * 11.5 + 1.4, 6.2);
            var rSignal = Math.sin(lt * 13);
            var rCheck = lHook.done ? 0 : Math.sin(rHook.lp * Math.PI * 2.5);
            drawHuman({
              x: rightWorkerX, y: baseY, dir: 1, hat: "cap",
              lean: rHook.moving ? 0.14 : 0.08,
              lf: rHook.moving ? rwStride.lf : [-5, 0],
              rf: rHook.moving ? rwStride.rf : [5, 0],
              lh: rHook.moving ? [6, -13 + rSignal * 2.5] : [3, -1 + rCheck * 2],
              rh: rHook.moving ? [7, -1] : [9, -4 - rCheck * 3],
              hipY: rHook.moving ? rwStride.hipY : -18.8,
              tool: "clipboard",
              toolAngle: rHook.moving ? -0.25 : (-0.08 + rCheck * 0.18)
            }, pal, t);
          }

          // =================================================================
          // ACT 2: CUT SHAPES + LONG FIGHT / KICK / FAR KNOCKBACK / CRACKS
          // =================================================================
          else if (t < ACTS.cut.end) {
            var lt = t - ACTS.cut.start;
            var dur = ACTS.cut.end - ACTS.cut.start;
            guideAlpha = 0.5;

            var fStart = 2.45, fEnd = 5.65; // 3.2s fight!
            var kickTime = fStart + (fEnd - fStart) * 0.45;
            var fighting = lt >= fStart && lt <= fEnd;
            var cutProgL = workWithPause(lt, dur - 0.18, fStart, fEnd, 0.56);
            var cutProgR = workWithPause(lt, dur - 0.18, fStart, fEnd, 0.56);
            var dmg = damageEnvelope(lt, kickTime, fEnd + 0.5, fEnd + 1.8);

            var cutXL = lerp(layout.startX - 2 * s, ampX + 10 * s, cutProgL);
            var cutXR = lerp(endX + 2 * s, invStartX - 4 * s, cutProgR);

            for (var i = 0; i < layout.glyphs.length; i++) {
              var g = layout.glyphs[i];
              if (g.isSpace) continue;
              if (!g.isAccent) {
                var cL = invLerp(g.x, g.x + g.w, cutXL);
                g.cutReveal = cL;
                g.rawBlock = 1 - cL * 0.94;
                if (cL > 0.95) g.seamAlpha = 0.72;
              } else {
                var cR = invLerp(g.x + g.w, g.x, cutXR);
                g.cutReveal = cR;
                g.rawBlock = 1 - cR * 0.94;
                if (cR > 0.95) g.seamAlpha = 0.72;
              }
              // Fighting damages the right-side structure (tilted crooked blocks + red cracks!)
              if (dmg > 0.01 && i >= accentStartIdx + 5) {
                var dAmt = (i % 2 === 0 ? 1 : -1) * dmg;
                g.rot = dAmt * 0.24;
                g.oy = -dmg * (3.5 + (i % 3) * 1.5) * s;
                g.ox = dmg * (i - accentStartIdx - 4) * 1.2 * s;
                g.crackAlpha = dmg;
              }
            }

            if (!fighting) {
              var lw1 = walkStride(lt * 7.5, 5.5);
              var h1 = drawHuman({
                x: cutXL - 18 * s, y: baseY, dir: 1, hat: "hardhat", lean: 0.24,
                lf: lw1.lf, rf: lw1.rf, lh: [3, 6], rh: [10, 4 + Math.sin(lt * 10) * 3],
                hipY: -18, tool: "saw", toolActive: true, toolAngle: 0
              }, pal, t);
              if (h1 && h1.tip && shouldSpawn("cut_l", 0.06, t)) {
                spawnSparks(h1.tip.x, h1.tip.y, 2, pal.sparkHot, 45, 115, 1.3, -Math.PI * 0.75, 290);
                spawnShavings(h1.tip.x, h1.tip.y, 1, pal.rawCutMetal);
              }

              var lw2 = walkStride(lt * 7.5 + 1.2, 5.5);
              var h2 = drawHuman({
                x: cutXR + 18 * s, y: baseY, dir: -1, hat: "visor", lean: 0.22,
                lf: lw2.lf, rf: lw2.rf, lh: [2, 6], rh: [10, 1 + Math.sin(lt * 12) * 3],
                hipY: -18, tool: "cutter", toolActive: true, toolAngle: 0.08
              }, pal, t);
              if (h2 && h2.tip && shouldSpawn("cut_r", 0.065, t)) {
                spawnSparks(h2.tip.x, h2.tip.y, 2, pal.accent, 40, 105, 1.4, -Math.PI * 0.25, 270);
                spawnShavings(h2.tip.x, h2.tip.y, 1, pal.accent);
              }
            } else {
              drawEpicKickFight({
                p: (lt - fStart) / (fEnd - fStart),
                centerX: ampX + 6 * s,
                kickerSide: 1, // Left kicks Right FAR RIGHT into "investigations"!
                leftHat: "hardhat", rightHat: "visor",
                leftTool: "saw", rightTool: "wrench",
                returnRightX: cutXR + 18 * s,
                pal: pal, t: t, key: "cut_fight",
                onKickImpact: function () {
                  shakeX = 6; shakeY = -3;
                }
              });
            }
          }

          // =================================================================
          // ACT 3: WELD SEAMS + LONG FIGHT / LEFT KNOCKBACK / RE-CRACKED SEAMS
          // =================================================================
          else if (t < ACTS.weld.end) {
            var lt = t - ACTS.weld.start;
            var dur = ACTS.weld.end - ACTS.weld.start;
            guideAlpha = 0.28;

            var fStart = 2.5, fEnd = 5.85; // 3.35s epic weld fight!
            var slamTime = fStart + (fEnd - fStart) * 0.72;
            var fighting = lt >= fStart && lt <= fEnd;
            var weldProgL = workWithPause(lt, dur - 0.18, fStart, fEnd, 0.56);
            var weldProgR = workWithPause(lt, dur - 0.18, fStart, fEnd, 0.56);
            var dmg = damageEnvelope(lt, slamTime, fEnd + 0.55, fEnd + 2.0);

            var weldXL = lerp(layout.startX, ampX + 10 * s, weldProgL);
            var weldXR = lerp(endX, invStartX, weldProgR);

            for (var i = 0; i < layout.glyphs.length; i++) {
              var g = layout.glyphs[i];
              if (g.isSpace) continue;
              g.rawBlock = 0;
              g.cutReveal = 1;
              if (!g.isAccent) {
                var doneL = g.cx <= weldXL;
                g.seamAlpha = doneL ? 0 : 0.92;
                g.metalFill = doneL ? 0.92 : 0.18;
                g.weldHeat = doneL ? clamp(1 - (weldXL - g.cx) / (46 * s), 0, 1) : 0;
                // Kicked welder slams into "Projects" — re-cracks seams & tilts letters!
                if (dmg > 0.01 && i <= 5) {
                  g.rot = (i % 2 === 0 ? -1 : 1) * dmg * 0.28;
                  g.oy = -dmg * (4 + (i % 3) * 1.4) * s;
                  g.ox = -dmg * (6 - i) * 1.1 * s;
                  g.crackAlpha = dmg;
                  g.seamAlpha = Math.max(g.seamAlpha, dmg * 0.95);
                  g.metalFill = lerp(g.metalFill, 0.35, dmg);
                }
              } else {
                var doneR = g.cx >= weldXR;
                g.seamAlpha = doneR ? 0 : 0.92;
                g.metalFill = doneR ? 0.92 : 0.18;
                g.weldHeat = doneR ? clamp(1 - (g.cx - weldXR) / (46 * s), 0, 1) : 0;
              }
            }

            if (!fighting) {
              var lw1 = walkStride(lt * 7, 4.5);
              var h1 = drawHuman({
                x: weldXL - 18 * s, y: baseY, dir: 1, hat: "visor", lean: 0.2,
                lf: lw1.lf, rf: lw1.rf, lh: [3, 6], rh: [11, 2],
                hipY: -18, tool: "torch", toolActive: true, toolAngle: 0.08
              }, pal, t);
              if (h1 && h1.tip && shouldSpawn("weld_l", 0.055, t)) {
                spawnSparks(h1.tip.x, h1.tip.y, 3, pal.sparkHot, 45, 130, 1.8, -Math.PI * 0.65, 240);
                spawnSparks(h1.tip.x, h1.tip.y, 2, pal.accent, 35, 95, 2.0, -Math.PI * 0.45, 260);
              }

              var lw2 = walkStride(lt * 7 + 1.5, 4.5);
              var h2 = drawHuman({
                x: weldXR + 18 * s, y: baseY, dir: -1, hat: "hardhat", lean: 0.2,
                lf: lw2.lf, rf: lw2.rf, lh: [2, 6], rh: [11, 2],
                hipY: -18, tool: "torch", toolActive: true, toolAngle: 0.08
              }, pal, t);
              if (h2 && h2.tip && shouldSpawn("weld_r", 0.055, t)) {
                spawnSparks(h2.tip.x, h2.tip.y, 3, pal.sparkHot, 45, 130, 1.8, -Math.PI * 0.35, 240);
                spawnSparks(h2.tip.x, h2.tip.y, 2, pal.accent, 35, 95, 2.0, -Math.PI * 0.55, 260);
              }
            } else {
              drawOverheadThrowFight({
                p: (lt - fStart) / (fEnd - fStart),
                centerX: ampX + 8 * s,
                leftHat: "visor", rightHat: "hardhat",
                leftTool: "torch", rightTool: "wrench",
                returnLeftX: weldXL - 18 * s,
                pal: pal, t: t, key: "weld_throw",
                onSlamImpact: function () {
                  shakeX = -7; shakeY = -4;
                }
              });

              // Panicked foreman waves clipboard during the overhead throw!
              drawHuman({
                x: Math.min(w - 18 * s, endX + 18 * s), y: baseY, dir: -1, hat: "cap", lean: -0.08,
                lf: [-5, 0], rf: [5, 0], lh: [-5, -10 + Math.sin(lt * 16) * 5],
                rh: [9, -8 - Math.sin(lt * 16) * 5], hipY: -19, tool: "clipboard", toolAngle: -0.2
              }, pal, t);
            }
          }

          // =================================================================
          // ACT 4: PAINT — CALM, HARMONIOUS & ZERO FIGHTING!
          // Roller coats "Projects &" white; brush coats "investigations" accent!
          // =================================================================
          else if (t < ACTS.paint.end) {
            var lt = t - ACTS.paint.start;
            var dur = ACTS.paint.end - ACTS.paint.start;
            guideAlpha = 0.08;

            var paintProg = easeInOutCubic(invLerp(0.15, dur - 0.25, lt));
            var paintXL = lerp(layout.startX, ampX + 14 * s, paintProg);
            var paintXR = lerp(endX, invStartX, paintProg);

            var bucketX = Math.min(w - 18 * s, endX + 20 * s);
            drawBucket(bucketX, baseY, pal, easeOutCubic(invLerp(0, 0.4, lt)) * (1 - invLerp(dur - 0.5, dur, lt)));

            for (var i = 0; i < layout.glyphs.length; i++) {
              var g = layout.glyphs[i];
              if (g.isSpace) continue;
              g.rawBlock = 0;
              g.cutReveal = 1;
              g.seamAlpha = 0;
              g.metalFill = 0.92;
              if (!g.isAccent) {
                g.paintReveal = invLerp(g.x, g.x + g.w, paintXL);
              } else {
                g.paintReveal = invLerp(g.x + g.w, g.x, paintXR);
              }
            }

            // Roller painter smoothly paints "Projects &" left-to-right
            var p1w = walkStride(lt * 8.5, 5.5);
            var rollBob = Math.sin(lt * 12) * 7;
            var ph1 = drawHuman({
              x: paintXL - 20 * s, y: baseY, dir: 1, hat: "cap", lean: 0.14,
              lf: p1w.lf, rf: p1w.rf, lh: [2, 6], rh: [9, -2 + rollBob * 0.55],
              hipY: p1w.hipY, tool: "roller", toolAngle: -0.2 + Math.sin(lt * 12) * 0.28
            }, pal, t);
            if (ph1 && ph1.tip && shouldSpawn("paint_l", 0.11, t)) {
              spawnPaint(ph1.tip.x, ph1.tip.y, 1, pal.ink);
            }

            // Brush painter smoothly paints "investigations" right-to-left (atop letters, zero overlap!)
            var p2w = walkStride(lt * 8.5 + 1.1, 5.5);
            var ph2 = drawHuman({
              x: paintXR + 14 * s, y: topY, shadowY: topY, dir: -1, hat: "bandana", lean: 0.24,
              lf: p2w.lf, rf: p2w.rf, lh: [-2, 6], rh: [10, 9 + Math.sin(lt * 16) * 4],
              hipY: -17.5, tool: "brush", toolAngle: 0.48 + Math.sin(lt * 16) * 0.3
            }, pal, t);
            if (ph2 && ph2.tip && shouldSpawn("paint_r", 0.095, t)) {
              spawnPaint(ph2.tip.x, ph2.tip.y, 2, pal.accent);
            }
          }

          // =================================================================
          // ACT 5: FINISHED SPOTLESS TITLE, VICTORY WAVE & SWEEP RESET
          // =================================================================
          else {
            var lt = t - ACTS.finish.start;
            var dur = ACTS.finish.end - ACTS.finish.start;
            var sweepStart = 2.85;
            var sweepProg = easeInOutCubic(invLerp(sweepStart, dur - 0.08, lt));
            var sweepX = lerp(layout.startX - 42 * s, endX + 54 * s, sweepProg);

            for (var i = 0; i < layout.glyphs.length; i++) {
              var g = layout.glyphs[i];
              if (g.isSpace) continue;
              g.rawBlock = 0; g.cutReveal = 1; g.seamAlpha = 0;
              if (lt >= sweepStart) {
                var cleared = g.cx < sweepX - 6 * s;
                g.paintReveal = cleared ? 0 : 1;
                g.metalFill = 0;
              } else {
                g.paintReveal = 1;
                g.metalFill = 1;
              }
              var wv = lt - (0.08 + (i / layout.glyphs.length) * 0.48);
              if (wv > 0 && wv < 0.42) {
                g.oy = -Math.sin((wv / 0.42) * Math.PI) * 4.5 * s;
              }
            }

            if (lt < sweepStart + 0.32) {
              var ulIn = easeOutCubic(invLerp(0.15, 0.95, lt));
              var ulOut = lt > sweepStart - 0.2 ? 1 - invLerp(sweepStart - 0.2, sweepStart + 0.32, lt) : 1;
              ctx.save();
              ctx.globalAlpha = 0.88 * ulOut;
              ctx.strokeStyle = pal.accent;
              ctx.lineWidth = Math.max(1.8, 2.5 * s);
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.moveTo(invStartX, baseY + layout.descent + 4 * s);
              ctx.lineTo(lerp(invStartX, endX, ulIn), baseY + layout.descent + 4 * s);
              ctx.stroke();
              ctx.restore();
            }

            if (lt < sweepStart + 0.45) {
              var waveAlpha = lt < sweepStart ? 1 : clamp(1 - (lt - sweepStart) / 0.4, 0, 1);
              var crew = [
                { x: layout.startX + 42 * s, hat: "hardhat", dir: 1, off: 0 },
                { x: ampX, hat: "visor", dir: 1, off: 1.4 },
                { x: endX - 42 * s, hat: "bandana", dir: -1, off: 2.5 }
              ];
              for (var c = 0; c < crew.length; c++) {
                var cr = crew[c];
                if (lt >= sweepStart && cr.x < sweepX) continue;
                drawHuman({
                  x: cr.x, y: topY, shadowY: topY, dir: cr.dir, alpha: waveAlpha,
                  hat: cr.hat, lean: Math.sin(lt * 5 + cr.off) * 0.08,
                  lf: [-5, 0], rf: [5, 0], lh: [-7, 5],
                  rh: [9, -11 + Math.sin(lt * 11 + cr.off) * 4.5], hipY: -19
                }, pal, t);
              }
            }

            if (lt >= sweepStart - 0.1) {
              var swWalk = walkStride(lt * 13, 8);
              if (shouldSpawn("sweep_dust", 0.085, t)) {
                spawnDust(sweepX + 16 * s, baseY, 2, pal.muted);
              }
              drawHuman({
                x: sweepX, y: baseY, dir: 1, hat: "cap", lean: 0.24,
                lf: swWalk.lf, rf: swWalk.rf, lh: [-2, 5], rh: [9, 6],
                hipY: swWalk.hipY, tool: "broom", toolAngle: Math.sin(lt * 13) * 0.1
              }, pal, t);
            }
          }

          if (guideAlpha > 0.02) {
            ctx.save();
            ctx.globalAlpha = guideAlpha;
            ctx.strokeStyle = pal.line;
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(Math.max(0, layout.startX - 18), baseY + 1);
            ctx.lineTo(Math.min(w, endX + 26), baseY + 1);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }

          drawGlyphs(pal);
          drawParticles();
          ctx.restore();
        }

        // Loop (auto-pauses off-screen or when tab is hidden for zero idle mobile CPU)
        var rafId = 0;
        var ptiVisible = true;
        var ptiTabActive = true;
        function resumePti() {
          if (ptiVisible && ptiTabActive && !rafId) {
            lastNow = performance.now();
            rafId = requestAnimationFrame(tick);
          }
        }
        function tick(now) {
          if (!ptiVisible || !ptiTabActive) {
            rafId = 0;
            return;
          }
          var dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
          lastNow = now;

          if (!reducedMotion) {
            if (activeMode === "auto") {
              clock = (clock + dt) % LOOP_DURATION;
            } else {
              var act = ACTS[activeMode];
              clock += dt;
              if (clock >= act.end || clock < act.start) {
                clock = act.start;
                particles.length = 0;
                ripples.length = 0;
              }
            }
            updateParticles(dt);
          }

          try { renderFrame(dt); } catch (e) {}
          rafId = requestAnimationFrame(tick);
        }

        function init() {
          measureLayout();
          renderFrame(0);
          if (typeof IntersectionObserver !== "undefined") {
            new IntersectionObserver(function (entries) {
              ptiVisible = entries[0] ? entries[0].isIntersecting : true;
              resumePti();
            }, { threshold: 0 }).observe(root);
          } else {
            ptiVisible = true;
          }
          document.addEventListener("visibilitychange", function () {
            ptiTabActive = !document.hidden;
            resumePti();
          });
          resumePti();
        }

        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(function () { measureLayout(); renderFrame(0); });
        }
        window.addEventListener("resize", function () { measureLayout(); renderFrame(0); });
        window.addEventListener("beforeunload", function () { cancelAnimationFrame(rafId); });

        init();
      })();
    
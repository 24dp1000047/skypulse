import { useEffect, useRef } from 'react';
import type { AtmospherePreset } from '../types/weather';

interface AtmosphereCanvasProps {
  preset: AtmospherePreset;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  depth: number;
}

interface CloudPuff {
  x: number;
  y: number;
  radius: number;
  speed: number;
  alpha: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

export function AtmosphereCanvas({ preset }: AtmosphereCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let rafId = 0;
    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    let clouds: CloudPuff[] = [];
    let flashAlpha = 0;
    let nextFlashAt = performance.now() + 3200 + Math.random() * 4500;
    let shootingStar: ShootingStar | null = null;
    let nextStarAt = performance.now() + 5000 + Math.random() * 6000;
    let paused = document.hidden;

    const seedClouds = (count: number, maxAlpha: number, speedScale = 1) => {
      clouds = Array.from({ length: count }, () => ({
        x: Math.random() * (width + 400) - 200,
        y: Math.random() * (height * 0.65),
        radius: 130 + Math.random() * 190,
        speed: (0.14 + Math.random() * 0.24) * speedScale,
        alpha: maxAlpha * (0.45 + Math.random() * 0.55),
      }));
    };

    const seedParticles = () => {
      const areaFactor = Math.max(0.65, Math.min(1.5, (width * height) / (1280 * 720)));
      clouds = [];
      particles = [];

      if (preset === 'rain' || preset === 'thunderstorm') {
        seedClouds(preset === 'thunderstorm' ? 9 : 6, preset === 'thunderstorm' ? 0.12 : 0.08, 1.3);
        const count = Math.round((preset === 'thunderstorm' ? 145 : 105) * areaFactor);
        particles = Array.from({ length: count }, () => {
          const depth = 0.5 + Math.random() * 0.9;
          return {
            x: Math.random() * (width + 120),
            y: Math.random() * height,
            vx: (-1.9 - Math.random() * 1.4) * depth,
            vy: (10.5 + Math.random() * 7.5) * depth,
            size: (13 + Math.random() * 14) * depth,
            alpha: (0.15 + Math.random() * 0.3) * depth,
            phase: 0,
            depth,
          };
        });
      } else if (preset === 'snow') {
        seedClouds(5, 0.07, 0.7);
        const count = Math.round(85 * areaFactor);
        particles = Array.from({ length: count }, () => {
          const depth = 0.45 + Math.random() * 0.95;
          return {
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (-0.35 + Math.random() * 0.7) * depth,
            vy: (0.65 + Math.random() * 1.25) * depth,
            size: (1.5 + Math.random() * 3.1) * depth,
            alpha: (0.3 + Math.random() * 0.5) * Math.min(1, depth),
            phase: Math.random() * Math.PI * 2,
            depth,
          };
        });
      } else if (preset === 'clear-night' || preset === 'partly-cloudy-night') {
        if (preset === 'partly-cloudy-night') {
          seedClouds(5, 0.06, 0.75);
        }
        const count = Math.round((preset === 'clear-night' ? 95 : 55) * areaFactor);
        particles = Array.from({ length: count }, () => ({
          x: Math.random() * width,
          y: Math.random() * (height * 0.78),
          vx: 0,
          vy: 0,
          size: 0.7 + Math.random() * 1.9,
          alpha: 0.25 + Math.random() * 0.65,
          phase: Math.random() * Math.PI * 2,
          depth: Math.random(),
        }));
      } else if (preset === 'fog' || preset === 'overcast') {
        seedClouds(preset === 'fog' ? 11 : 8, preset === 'fog' ? 0.12 : 0.085, preset === 'fog' ? 0.6 : 0.8);
      } else if (preset === 'partly-cloudy-day') {
        seedClouds(7, 0.095, 0.9);
        particles = Array.from({ length: 18 }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: 0.14 + Math.random() * 0.18,
          vy: -0.05 + Math.random() * 0.1,
          size: 2 + Math.random() * 3,
          alpha: 0.1 + Math.random() * 0.14,
          phase: Math.random() * Math.PI * 2,
          depth: 1,
        }));
      } else {
        // clear-day: warm gentle sun + soft wispy clouds + sunlit motes
        seedClouds(4, 0.06, 0.6);
        particles = Array.from({ length: 24 }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: 0.12 + Math.random() * 0.22,
          vy: -0.08 + Math.random() * 0.14,
          size: 2 + Math.random() * 3.8,
          alpha: 0.12 + Math.random() * 0.18,
          phase: Math.random() * Math.PI * 2,
          depth: 1,
        }));
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedParticles();
    };

    const drawClouds = (tint: string) => {
      for (const c of clouds) {
        c.x += c.speed;
        if (c.x - c.radius > width + 80) {
          c.x = -c.radius - 60;
          c.y = Math.random() * (height * 0.68);
        }
        const grad = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.radius);
        grad.addColorStop(0, `rgba(${tint}, ${c.alpha})`);
        grad.addColorStop(0.55, `rgba(${tint}, ${c.alpha * 0.45})`);
        grad.addColorStop(1, `rgba(${tint}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawSun = (now: number, strength: number) => {
      const sx = width * 0.84;
      const sy = Math.min(180, height * 0.18);
      const pulse = 1 + Math.sin(now * 0.0007) * 0.05;

      // Wide ambient golden glow
      const halo = ctx.createRadialGradient(sx, sy, 12, sx, sy, 320 * pulse);
      halo.addColorStop(0, `rgba(254, 240, 138, ${0.42 * strength})`);
      halo.addColorStop(0.28, `rgba(253, 224, 71, ${0.18 * strength})`);
      halo.addColorStop(0.6, `rgba(251, 191, 36, ${0.06 * strength})`);
      halo.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, 320 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Slowly rotating subtle sun rays
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(now * 0.000045);
      const rayCount = 10;
      for (let i = 0; i < rayCount; i++) {
        ctx.rotate((Math.PI * 2) / rayCount);
        const rayGrad = ctx.createLinearGradient(0, 0, 220, 0);
        rayGrad.addColorStop(0, `rgba(254, 243, 199, ${0.11 * strength})`);
        rayGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(220, -34);
        ctx.lineTo(220, 34);
        ctx.lineTo(0, 10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Crisp soft sun core
      const core = ctx.createRadialGradient(sx, sy, 0, sx, sy, 46);
      core.addColorStop(0, `rgba(255, 251, 235, ${0.9 * strength})`);
      core.addColorStop(0.55, `rgba(253, 224, 71, ${0.55 * strength})`);
      core.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(sx, sy, 46, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawMoon = () => {
      const mx = width * 0.84;
      const my = Math.min(150, height * 0.16);
      const glow = ctx.createRadialGradient(mx, my, 10, mx, my, 150);
      glow.addColorStop(0, 'rgba(224, 231, 255, 0.24)');
      glow.addColorStop(0.45, 'rgba(165, 180, 252, 0.08)');
      glow.addColorStop(1, 'rgba(165, 180, 252, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(mx, my, 150, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(241, 245, 249, 0.82)';
      ctx.beginPath();
      ctx.arc(mx, my, 22, 0, Math.PI * 2);
      ctx.fill();
    };

    const draw = (now: number) => {
      if (paused) return;
      ctx.clearRect(0, 0, width, height);

      if (preset === 'clear-day') {
        drawSun(now, 1);
        drawClouds('255, 255, 255');
        ctx.fillStyle = '#fef9c3';
        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x > width + 10) p.x = -10;
          if (p.y > height + 10) p.y = -10;
          if (p.y < -10) p.y = height + 10;
          ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(now * 0.001 + p.phase));
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (preset === 'partly-cloudy-day') {
        drawSun(now, 0.6);
        drawClouds('226, 232, 240');
        ctx.fillStyle = '#fef9c3';
        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x > width + 10) p.x = -10;
          if (p.y > height + 10) p.y = -10;
          if (p.y < -10) p.y = height + 10;
          ctx.globalAlpha = p.alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (preset === 'rain' || preset === 'thunderstorm') {
        drawClouds(preset === 'thunderstorm' ? '148, 163, 184' : '186, 210, 232');
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.62)';
        ctx.lineCap = 'round';
        for (const p of particles) {
          ctx.lineWidth = Math.max(0.9, p.depth * 1.15);
          ctx.globalAlpha = p.alpha;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 1.5, p.y + p.size);
          ctx.stroke();

          p.x += p.vx;
          p.y += p.vy;
          if (p.y > height + 30) {
            p.y = -30;
            p.x = Math.random() * (width + 120);
          }
          if (p.x < -30) p.x = width + 40;
        }

        if (preset === 'thunderstorm') {
          if (now >= nextFlashAt) {
            flashAlpha = 0.28;
            nextFlashAt = now + 4000 + Math.random() * 6500;
          }
          if (flashAlpha > 0.005) {
            ctx.globalAlpha = flashAlpha;
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(0, 0, width, height);
            flashAlpha *= 0.87;
          }
        }
      } else if (preset === 'snow') {
        drawClouds('226, 232, 240');
        ctx.fillStyle = '#f8fafc';
        for (const p of particles) {
          p.phase += 0.018;
          p.x += p.vx + Math.sin(p.phase) * 0.4;
          p.y += p.vy;
          ctx.globalAlpha = p.alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();

          if (p.y > height + 10) {
            p.y = -10;
            p.x = Math.random() * width;
          }
          if (p.x > width + 10) p.x = -10;
          if (p.x < -10) p.x = width + 10;
        }
      } else if (preset === 'clear-night' || preset === 'partly-cloudy-night') {
        drawMoon();
        if (preset === 'partly-cloudy-night') {
          drawClouds('148, 163, 184');
        }
        ctx.fillStyle = '#e2e8f0';
        for (const p of particles) {
          const twinkle = 0.5 + 0.5 * Math.sin(now * 0.0018 + p.phase);
          ctx.globalAlpha = p.alpha * twinkle;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }

        // Occasional subtle shooting star
        if (!shootingStar && now >= nextStarAt) {
          shootingStar = {
            x: Math.random() * width * 0.6,
            y: Math.random() * height * 0.28,
            vx: 8 + Math.random() * 4,
            vy: 3.2 + Math.random() * 2,
            life: 0,
            maxLife: 36,
          };
          nextStarAt = now + 7000 + Math.random() * 9000;
        }
        if (shootingStar) {
          const t = 1 - shootingStar.life / shootingStar.maxLife;
          ctx.globalAlpha = Math.max(0, t * 0.8);
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(shootingStar.x, shootingStar.y);
          ctx.lineTo(shootingStar.x - shootingStar.vx * 5, shootingStar.y - shootingStar.vy * 5);
          ctx.stroke();
          shootingStar.x += shootingStar.vx;
          shootingStar.y += shootingStar.vy;
          shootingStar.life += 1;
          if (shootingStar.life >= shootingStar.maxLife) shootingStar = null;
        }
      } else {
        drawClouds('226, 232, 240');
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(draw);
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (!paused) {
        rafId = window.requestAnimationFrame(draw);
      } else {
        window.cancelAnimationFrame(rafId);
      }
    };

    resize();
    rafId = window.requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [preset]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}

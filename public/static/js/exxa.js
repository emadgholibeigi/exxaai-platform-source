(() => {
    'use strict';

    const doc = document;
    const root = doc.documentElement;
    const body = doc.body;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

    let loaderDone = false;
    const ready = () => {
        if (loaderDone) return;
        loaderDone = true;
        window.setTimeout(() => body.classList.add('is-loaded'), reduceMotion ? 0 : 520);
    };
    if (doc.readyState !== 'loading') ready();
    else doc.addEventListener('DOMContentLoaded', ready, { once: true });
    window.addEventListener('load', ready, { once: true });
    window.setTimeout(ready, 1800);

    // Scroll-driven sections change their final height during startup. Re-align
    // deep links after that layout settles so #contact never lands in empty
    // journey space (notably after a successful form submission).
    if (window.location.hash) {
        const alignHashTarget = () => {
            const target = doc.getElementById(window.location.hash.slice(1));
            if (target) target.scrollIntoView({ block: 'start', behavior: 'auto' });
        };
        [80, 500, 1600].forEach(delay => window.setTimeout(alignHashTarget, delay));
        window.addEventListener('load', () => window.setTimeout(alignHashTarget, 900), { once: true });
    }

    // Header behavior
    const header = doc.querySelector('[data-header]');
    let lastScroll = window.scrollY;
    if (header) {
        const updateHeader = () => {
            const current = window.scrollY;
            header.classList.toggle('is-scrolled', current > 24);
            header.classList.toggle('is-hidden', current > lastScroll && current > 320 && !body.classList.contains('menu-open'));
            lastScroll = current;
        };
        window.addEventListener('scroll', updateHeader, { passive: true });
        updateHeader();
    }

    // Mobile menu
    const menuToggle = doc.querySelector('[data-menu-toggle]');
    const mobileMenu = doc.querySelector('[data-mobile-menu]');
    const closeMenu = () => {
        if (!menuToggle || !mobileMenu) return;
        menuToggle.setAttribute('aria-expanded', 'false');
        mobileMenu.setAttribute('aria-hidden', 'true');
        mobileMenu.classList.remove('is-open');
        body.classList.remove('menu-open');
        body.style.overflow = '';
    };
    if (menuToggle && mobileMenu) {
        menuToggle.addEventListener('click', () => {
            const open = menuToggle.getAttribute('aria-expanded') !== 'true';
            menuToggle.setAttribute('aria-expanded', String(open));
            mobileMenu.setAttribute('aria-hidden', String(!open));
            mobileMenu.classList.toggle('is-open', open);
            body.classList.toggle('menu-open', open);
            body.style.overflow = open ? 'hidden' : '';
        });
        mobileMenu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
        doc.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
    }

    // Reveal and word choreography
    doc.querySelectorAll('.split-text').forEach(element => {
        const words = element.textContent.trim().split(/\s+/);
        element.textContent = '';
        words.forEach((word, index) => {
            const shell = doc.createElement('span');
            const inner = doc.createElement('i');
            shell.className = 'split-word';
            inner.textContent = word;
            inner.style.transitionDelay = `${Math.min(index * 36, 360)}ms`;
            shell.appendChild(inner);
            element.appendChild(shell);
            if (index < words.length - 1) element.appendChild(doc.createTextNode(' '));
        });
    });
    const revealItems = doc.querySelectorAll('.reveal, .split-text');
    if ('IntersectionObserver' in window && !reduceMotion) {
        const revealObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('in-view');
                    revealObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });
        revealItems.forEach(item => revealObserver.observe(item));
    } else {
        revealItems.forEach(item => item.classList.add('in-view'));
    }

    // Custom orbital cursor
    if (finePointer && !reduceMotion) {
        const dot = doc.querySelector('.cursor-dot');
        const orbit = doc.querySelector('.cursor-orbit');
        if (dot && orbit) {
            let x = window.innerWidth / 2, y = window.innerHeight / 2;
            let ox = x, oy = y;
            window.addEventListener('pointermove', event => {
                x = event.clientX; y = event.clientY;
                dot.style.transform = `translate3d(${x}px,${y}px,0)`;
                body.classList.add('cursor-ready');
            }, { passive: true });
            const follow = () => {
                ox += (x - ox) * .16; oy += (y - oy) * .16;
                orbit.style.transform = `translate3d(${ox}px,${oy}px,0)`;
                requestAnimationFrame(follow);
            };
            follow();
            doc.querySelectorAll('a,button,input,textarea,[data-tilt]').forEach(item => {
                item.addEventListener('pointerenter', () => body.classList.add('cursor-hover'));
                item.addEventListener('pointerleave', () => body.classList.remove('cursor-hover'));
            });
        }
    }

    // Magnetic controls
    if (finePointer && !reduceMotion) {
        doc.querySelectorAll('.magnetic').forEach(element => {
            element.addEventListener('pointermove', event => {
                const rect = element.getBoundingClientRect();
                const dx = (event.clientX - rect.left - rect.width / 2) * .16;
                const dy = (event.clientY - rect.top - rect.height / 2) * .16;
                element.style.transform = `translate3d(${dx}px,${dy}px,0)`;
            });
            element.addEventListener('pointerleave', () => { element.style.transform = ''; });
        });
    }

    // 3D cards
    if (finePointer && !reduceMotion) {
        doc.querySelectorAll('[data-tilt]').forEach(card => {
            card.addEventListener('pointermove', event => {
                const rect = card.getBoundingClientRect();
                const rx = ((event.clientY - rect.top) / rect.height - .5) * -5;
                const ry = ((event.clientX - rect.left) / rect.width - .5) * 6;
                card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
            });
            card.addEventListener('pointerleave', () => { card.style.transform = ''; });
        });
    }

    // Hero depth
    const heroArt = doc.querySelector('[data-parallax]');
    if (heroArt && !reduceMotion) {
        window.addEventListener('pointermove', event => {
            const x = (event.clientX / window.innerWidth - .5) * -1.2;
            const y = (event.clientY / window.innerHeight - .5) * -1.2;
            heroArt.style.transform = `scale(1.07) translate3d(${x}%,${y}%,0)`;
        }, { passive: true });
    }

    function createParticleField(canvas, mode = 'hero') {
        if (!canvas || reduceMotion) return;
        const context = canvas.getContext('2d');
        const parent = canvas.parentElement;
        let width = 0, height = 0, dpr = 1;
        let pointer = { x: -1000, y: -1000 };
        let particles = [];
        const count = mode === 'hero' ? 55 : 36;

        const resize = () => {
            const rect = parent.getBoundingClientRect();
            width = rect.width; height = rect.height;
            dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
            canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            particles = Array.from({ length: Math.max(18, Math.round(count * width / 1440)) }, () => ({
                x: Math.random() * width,
                y: Math.random() * height,
                vx: (Math.random() - .5) * .13,
                vy: (Math.random() - .5) * .13,
                radius: Math.random() * 1.25 + .35,
                alpha: Math.random() * .5 + .15,
            }));
        };
        parent.addEventListener('pointermove', event => {
            const rect = parent.getBoundingClientRect();
            pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
        }, { passive: true });
        parent.addEventListener('pointerleave', () => { pointer = { x: -1000, y: -1000 }; });

        const frame = () => {
            context.clearRect(0, 0, width, height);
            if (mode === 'orbit') {
                context.save();
                context.translate(width * .72, height * .5);
                context.strokeStyle = 'rgba(139,92,246,.12)'; context.lineWidth = 1;
                [180, 300, 460, 650].forEach((radius, i) => {
                    context.beginPath();
                    context.ellipse(0, 0, radius, radius * .44, -.3, i * .7, Math.PI * (1.35 + i * .15));
                    context.stroke();
                });
                context.restore();
            }
            particles.forEach((particle, index) => {
                const dx = particle.x - pointer.x, dy = particle.y - pointer.y;
                const distance = Math.hypot(dx, dy);
                if (distance < 110 && distance > 0) {
                    particle.x += dx / distance * .32; particle.y += dy / distance * .32;
                }
                particle.x += particle.vx; particle.y += particle.vy;
                if (particle.x < -10) particle.x = width + 10;
                if (particle.x > width + 10) particle.x = -10;
                if (particle.y < -10) particle.y = height + 10;
                if (particle.y > height + 10) particle.y = -10;
                context.beginPath();
                context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
                context.fillStyle = `rgba(${mode === 'hero' ? '198,228,255' : '158,255,161'},${particle.alpha})`;
                context.fill();
                if (mode === 'hero') {
                    for (let j = index + 1; j < particles.length; j++) {
                        const other = particles[j];
                        const linkDistance = Math.hypot(particle.x - other.x, particle.y - other.y);
                        if (linkDistance < 90) {
                            context.beginPath(); context.moveTo(particle.x, particle.y); context.lineTo(other.x, other.y);
                            context.strokeStyle = `rgba(127,116,220,${(1 - linkDistance / 90) * .12})`; context.stroke();
                        }
                    }
                }
            });
            requestAnimationFrame(frame);
        };
        resize(); frame();
        window.addEventListener('resize', resize, { passive: true });
    }
    createParticleField(doc.querySelector('[data-particle-canvas]'), 'hero');
    createParticleField(doc.querySelector('[data-orbit-canvas]'), 'orbit');

    function createCaseSignal(canvas) {
        if (!canvas || reduceMotion) return;
        const context = canvas.getContext('2d');
        const parent = canvas.closest('.case-hero') || canvas.parentElement;
        const caseRoot = canvas.closest('.case');
        let width = 0, height = 0, dpr = 1, time = 0;
        const accent = getComputedStyle(caseRoot || root).getPropertyValue('--accent').trim() || '#8B5CF6';
        const hex = accent.replace('#', '');
        const color = {
            r: parseInt(hex.slice(0, 2), 16) || 139,
            g: parseInt(hex.slice(2, 4), 16) || 92,
            b: parseInt(hex.slice(4, 6), 16) || 246,
        };
        const resize = () => {
            const rect = parent.getBoundingClientRect();
            width = rect.width; height = rect.height;
            dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
            canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        const frame = () => {
            time += .008;
            context.clearRect(0, 0, width, height);
            context.lineWidth = 1;
            for (let i = 0; i < 9; i++) {
                const y = height * (.18 + i * .075) + Math.sin(time * 3 + i) * 16;
                const start = (time * 260 + i * 90) % (width + 260) - 260;
                context.beginPath();
                context.moveTo(start, y);
                context.lineTo(start + 170, y + Math.sin(time * 5 + i) * 26);
                context.lineTo(start + 260, y + Math.cos(time * 4 + i) * 18);
                context.strokeStyle = `rgba(${color.r},${color.g},${color.b},${.12 + i * .012})`;
                context.stroke();
            }
            context.save();
            context.translate(width * .78, height * .42);
            for (let r = 80; r < Math.min(width, height) * .42; r += 86) {
                context.beginPath();
                context.arc(0, 0, r, time + r * .01, time + r * .01 + Math.PI * 1.2);
                context.strokeStyle = `rgba(${color.r},${color.g},${color.b},.12)`;
                context.stroke();
            }
            context.restore();
            requestAnimationFrame(frame);
        };
        resize(); frame();
        window.addEventListener('resize', resize, { passive: true });
    }
    createCaseSignal(doc.querySelector('[data-case-signal]'));

    // Project archive — carousel + drag + keyboard
    const deckSection = doc.querySelector('[data-project-deck]');
    if (deckSection) {
        const viewport = deckSection.querySelector('.project-deck');
        const rail = deckSection.querySelector('[data-project-rail]');
        const cards = Array.from(deckSection.querySelectorAll('[data-project-card]'));
        const prev = deckSection.querySelector('[data-project-prev]');
        const next = deckSection.querySelector('[data-project-next]');
        const currentLabel = deckSection.querySelector('[data-project-current]');
        const progress = deckSection.querySelector('[data-project-progress]');
        const isRtl = root.dir === 'rtl';
        const forwardKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
        const editableSelector = 'input,textarea,select,[contenteditable="true"]';
        const interactiveSelector = 'a,button,input,textarea,select,[contenteditable="true"],[role="button"]';
        const focusableSelector = 'a[href],button,input,textarea,select,[tabindex]';
        let index = 0;
        let dragging = false;
        let startX = 0;
        let dragX = 0;

        const positionRail = (animate = true) => {
            if (!cards.length || !rail || !viewport) return;
            rail.style.transitionDuration = animate ? '' : '0s';
            const card = cards[index];
            const viewportWidth = viewport.clientWidth;
            const target = viewportWidth / 2 - (card.offsetLeft + card.offsetWidth / 2) + dragX;
            rail.style.transform = `translate3d(${target}px,0,0)`;
        };
        const update = (nextIndex, animate = true) => {
            if (!cards.length) return;
            index = (nextIndex + cards.length) % cards.length;
            cards.forEach((card, cardIndex) => {
                const active = cardIndex === index;
                card.classList.toggle('is-active', active);
                card.setAttribute('aria-hidden', String(!active));
                card.toggleAttribute('inert', !active);
                card.querySelectorAll(focusableSelector).forEach(control => {
                    if (!control.hasAttribute('data-project-tabindex')) {
                        control.dataset.projectTabindex = control.getAttribute('tabindex') || '';
                    }
                    if (active) {
                        const originalTabIndex = control.dataset.projectTabindex;
                        if (originalTabIndex) control.setAttribute('tabindex', originalTabIndex);
                        else control.removeAttribute('tabindex');
                    } else {
                        control.setAttribute('tabindex', '-1');
                    }
                });
            });
            if (currentLabel) currentLabel.textContent = String(index + 1).padStart(2, '0');
            if (progress) progress.style.transform = `scaleX(${(index + 1) / cards.length})`;
            dragX = 0; positionRail(animate);
        };
        prev?.addEventListener('click', () => update(index - 1));
        next?.addEventListener('click', () => update(index + 1));
        cards.forEach((card, cardIndex) => card.addEventListener('click', event => {
            if (Math.abs(dragX) < 4 && cardIndex !== index && !event.target.closest('a')) update(cardIndex);
        }));
        const deckIsVisible = () => {
            if (!viewport) return false;
            const rect = viewport.getBoundingClientRect();
            return rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
        };
        doc.addEventListener('keydown', event => {
            if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
            const target = event.target instanceof Element ? event.target : null;
            if (target?.closest(editableSelector)) return;
            const interactiveTarget = target?.closest(interactiveSelector);
            if (interactiveTarget && !deckSection.contains(interactiveTarget)) return;
            if (!deckSection.contains(doc.activeElement) && !deckIsVisible()) return;
            event.preventDefault();
            update(index + (event.key === forwardKey ? 1 : -1));
            viewport?.focus({ preventScroll: true });
        });
        viewport?.addEventListener('wheel', event => {
            if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey) {
                const wheelDelta = event.deltaX + event.deltaY;
                if (!wheelDelta) return;
                event.preventDefault();
                const forward = isRtl ? wheelDelta < 0 : wheelDelta > 0;
                update(index + (forward ? 1 : -1));
            }
        }, { passive: false });
        viewport?.addEventListener('pointerdown', event => {
            if (event.button !== 0) return;
            const target = event.target instanceof Element ? event.target : null;
            if (target?.closest(interactiveSelector)) return;
            dragging = true; startX = event.clientX; dragX = 0;
            viewport.focus({ preventScroll: true });
            viewport.setPointerCapture(event.pointerId); viewport.classList.add('is-dragging');
            rail.style.transitionDuration = '0s';
        });
        viewport?.addEventListener('pointermove', event => {
            if (!dragging) return;
            dragX = event.clientX - startX; positionRail(false);
        });
        const endDrag = () => {
            if (!dragging) return;
            dragging = false; viewport.classList.remove('is-dragging');
            const threshold = Math.min(100, viewport.clientWidth * .12);
            if (Math.abs(dragX) > threshold) {
                const forward = isRtl ? dragX > 0 : dragX < 0;
                update(index + (forward ? 1 : -1));
            }
            else update(index);
        };
        viewport?.addEventListener('pointerup', endDrag);
        viewport?.addEventListener('pointercancel', endDrag);
        window.addEventListener('resize', () => positionRail(false), { passive: true });
        window.setTimeout(() => update(0, false), 30);
    }

    const previousCaseLink = doc.querySelector('[data-case-prev]');
    const nextCaseLink = doc.querySelector('[data-case-next]');
    if (previousCaseLink || nextCaseLink) {
        const nextCaseKey = root.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
        doc.addEventListener('keydown', event => {
            if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
            const target = event.target instanceof Element ? event.target : null;
            if (target?.closest('input,textarea,select,[contenteditable="true"]')) return;
            const destination = event.key === nextCaseKey ? nextCaseLink : previousCaseLink;
            if (!destination) return;
            event.preventDefault();
            window.location.assign(destination.href);
        });
    }

    // Toasts leave quietly
    window.setTimeout(() => {
        doc.querySelectorAll('.toast').forEach(toast => {
            toast.style.opacity = '0'; toast.style.transform = 'translateY(-8px)';
            window.setTimeout(() => toast.remove(), 450);
        });
    }, 5000);
})();

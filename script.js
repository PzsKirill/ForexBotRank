/* =============================================================================
   ForexBotRank — interactions
   ============================================================================= */

(function () {
    'use strict';

    /* -----------------------------------------------------------------------
       Preloader — covers the viewport until window 'load' fires, then fades
       out via opacity + blur. Enforces a minimum display time so the splash
       feels intentional on fast connections rather than flashing. Cycles a
       set of status messages while visible. After hiding, refreshes AOS so
       scroll animations fire from a clean state instead of having silently
       triggered while the curtain was up.
       --------------------------------------------------------------------- */
    function initPreloader() {
        var el = document.getElementById('preloader');
        if (!el) {
            initAos();
            return;
        }

        var MIN_DISPLAY_MS = 1400;
        var FADE_MS = 800;
        var startTime = Date.now();
        var statusEl = el.querySelector('[data-preloader-status]');
        var messages = [
            'Initializing Trading Systems',
            'AI Market Analysis',
            'Loading Strategies'
        ];
        var statusIdx = 0;
        var statusTimer = null;

        if (statusEl) {
            statusTimer = setInterval(function () {
                statusIdx = (statusIdx + 1) % messages.length;
                statusEl.style.opacity = '0';
                setTimeout(function () {
                    statusEl.textContent = messages[statusIdx];
                    statusEl.style.opacity = '1';
                }, 220);
            }, 1500);
        }

        function hide() {
            var elapsed = Date.now() - startTime;
            var wait = Math.max(0, MIN_DISPLAY_MS - elapsed);

            setTimeout(function () {
                if (statusTimer) clearInterval(statusTimer);
                el.classList.add('is-hidden');
                document.body.classList.remove('is-loading');

                setTimeout(function () {
                    if (el.parentNode) el.parentNode.removeChild(el);
                    // AOS scanned the page while the preloader was up — refresh
                    // so it re-evaluates which elements are now in view.
                    if (window.AOS && typeof window.AOS.refresh === 'function') {
                        window.AOS.refresh();
                    }
                }, FADE_MS);
            }, wait);
        }

        if (document.readyState === 'complete') {
            hide();
        } else {
            window.addEventListener('load', hide, { once: true });
        }

        // Boot AOS now so its initial scan runs; animations stay invisible
        // under the preloader, and the refresh after hide replays them.
        initAos();
    }

    /* -----------------------------------------------------------------------
       AOS — site-wide scroll animations. Markup uses data-aos attributes;
       this just boots the library with a one-shot, smooth-easing config.
       --------------------------------------------------------------------- */
    function initAos() {
        if (!window.AOS) return;
        window.AOS.init({
            duration: 800,
            easing: 'ease-out-cubic',
            once: true,
            offset: 80,
            disable: function () {
                return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            }
        });
    }

    /* -----------------------------------------------------------------------
       Testimonials slider — Slick. Two slides on desktop, one on mobile.
       Custom arrow buttons in the section header are bound via prevArrow /
       nextArrow so we keep full control over their styling.
       --------------------------------------------------------------------- */
    function initTestimonialsSlider() {
        var $ = window.jQuery;
        if (!$ || !$.fn || !$.fn.slick) return;

        var $slider = $('.user-testimonials__slider');
        if (!$slider.length || $slider.hasClass('slick-initialized')) return;

        // Slick needs at least slidesToShow * 2 slides for infinite mode to
        // work cleanly. With only 2 source cards, clone them once so the
        // track has 4 — the carousel can now actually advance.
        var slidesToShow = 2;
        var minSlides = slidesToShow * 2;
        var $original = $slider.children();
        while ($slider.children().length < minSlides) {
            $original.clone(true).appendTo($slider);
        }

        // Pre-position arrow buttons inside the section nav. Without
        // `appendArrows`, Slick detaches our custom buttons and reattaches
        // them at the end of the slider container — moving them out of the
        // header.
        $slider.slick({
            slidesToShow: slidesToShow,
            slidesToScroll: 1,
            arrows: true,
            dots: false,
            infinite: true,
            speed: 450,
            cssEase: 'cubic-bezier(0.22, 1, 0.36, 1)',
            prevArrow: $('.ut-arrow--prev'),
            nextArrow: $('.ut-arrow--next'),
            appendArrows: $('.user-testimonials__nav'),
            responsive: [
                { breakpoint: 768, settings: { slidesToShow: 1 } }
            ]
        });
    }

    /* -----------------------------------------------------------------------
       Stat counters — animate from 0 to data-target the first time the number
       scrolls into view. One-shot, like the reveal-on-scroll above.
       --------------------------------------------------------------------- */
    function animateCounter(el) {
        var target = parseInt(el.getAttribute('data-target'), 10);
        if (isNaN(target)) return;

        var duration = 3500;
        var startTime = null;

        function step(ts) {
            if (startTime === null) startTime = ts;
            var progress = Math.min((ts - startTime) / duration, 1);
            // easeOutCubic — quick start, soft landing
            var eased = 1 - Math.pow(1 - progress, 3);
            var value = Math.floor(target * eased);
            el.textContent = value.toLocaleString('en-US');
            if (progress < 1) {
                requestAnimationFrame(step);
            } else {
                el.textContent = target.toLocaleString('en-US');
            }
        }

        requestAnimationFrame(step);
    }

    function initStatCounters() {
        var counters = document.querySelectorAll('.js-counter');
        if (!counters.length) return;

        if (!('IntersectionObserver' in window)) {
            counters.forEach(function (el) { animateCounter(el); });
            return;
        }

        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    animateCounter(entry.target);
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });

        counters.forEach(function (el) { io.observe(el); });
    }

    /* -----------------------------------------------------------------------
       FAQ accordion — intercepts the native <details> toggle so we can
       animate the answer's height between 0 and its measured scrollHeight.
       Native <details> toggles instantly; without this, CSS height transitions
       have nothing to interpolate from.
       --------------------------------------------------------------------- */
    function initFaqAccordion() {
        var items = document.querySelectorAll('.faq__item');
        if (!items.length) return;

        items.forEach(function (item) {
            var summary = item.querySelector('.faq__question');
            var answer = item.querySelector('.faq__answer');
            if (!summary || !answer) return;

            // Pre-opened items render at full height immediately
            if (item.hasAttribute('open')) {
                answer.style.height = 'auto';
            }

            summary.addEventListener('click', function (e) {
                e.preventDefault();

                if (item.hasAttribute('open')) {
                    // Closing: lock to current height, then transition to 0
                    var currentHeight = answer.scrollHeight;
                    answer.style.height = currentHeight + 'px';
                    void answer.offsetHeight; // force reflow
                    answer.style.height = '0px';

                    var onClose = function () {
                        item.removeAttribute('open');
                        answer.removeEventListener('transitionend', onClose);
                    };
                    answer.addEventListener('transitionend', onClose);
                } else {
                    // Opening: set open first so content lays out, measure, transition
                    item.setAttribute('open', '');
                    answer.style.height = '0px';
                    void answer.offsetHeight; // force reflow
                    answer.style.height = answer.scrollHeight + 'px';

                    var onOpen = function () {
                        // Switch to auto so resizing/word-wrap stays responsive
                        answer.style.height = 'auto';
                        answer.removeEventListener('transitionend', onOpen);
                    };
                    answer.addEventListener('transitionend', onOpen);
                }
            });
        });
    }

    function init() {
        initPreloader();
        initTestimonialsSlider();
        initStatCounters();
        initFaqAccordion();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

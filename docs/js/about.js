
document.addEventListener('DOMContentLoaded', function() {
    initScrollAnimations();
});

function initScrollAnimations() {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -100px 0px'
    };
    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            } else {
                entry.target.classList.remove('visible');
            }
        });
    }, observerOptions);
    document.querySelectorAll('.reveal').forEach(element => {
        revealObserver.observe(element);
    });
}

document.getElementById('menuToggle').addEventListener('click', function() {
    document.getElementById('sideMenu').classList.toggle('open');
});
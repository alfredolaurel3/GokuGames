const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = 1024;
canvas.height = 576;

const gravity = 0.7;

class Sprite {
    constructor({ position, frames = [], scale = 1, offset = { x: 0, y: 0 }, width, height, shouldMirror = false }) {
        this.position = position;
        this.width = width || 50;
        this.height = height || 150;
        this.frames = frames.map(src => {
            const img = new Image();
            img.src = src;
            return img;
        });
        this.scale = scale;
        this.framesMax = frames.length || 1;
        this.framesCurrent = 0;
        this.framesElapsed = 0;
        this.framesHold = 5;
        this.offset = offset;
        this.isUltimate = false;
        this.isAttacking = false;
        this.ultimateLoopCount = 0;
        this.shouldMirror = shouldMirror;
    }

    draw() {
        const currentImg = this.frames[this.framesCurrent];
        const isBackground = this.width === canvas.width;
        
        if (currentImg && currentImg.complete) {
            const drawWidth = isBackground ? this.width + 100 : currentImg.width * this.scale;
            const drawHeight = isBackground ? this.height + 100 : currentImg.height * this.scale;
            
            const drawX = isBackground ? this.position.x - 50 : this.position.x - this.offset.x;
            const drawY = isBackground ? this.position.y - 50 : this.position.y - this.offset.y;

            ctx.save();
            if (this.shouldMirror) {
                // Flip horizontally
                ctx.translate(drawX + drawWidth, drawY);
                ctx.scale(-1, 1);
                ctx.drawImage(
                    currentImg,
                    0,
                    0,
                    drawWidth,
                    drawHeight
                );
            } else {
                ctx.drawImage(
                    currentImg,
                    drawX,
                    drawY,
                    drawWidth,
                    drawHeight
                );
            }
            ctx.restore();
        } else if (!isBackground) {
            // Fallback for missing frames
            ctx.fillStyle = this.color || 'red';
            ctx.fillRect(this.position.x, this.position.y, this.width, this.height);
        }
    }

    animateFrames() {
        this.framesElapsed++;

        const currentHold = this.isUltimate ? 10 : this.framesHold;

        if (this.framesElapsed % currentHold === 0) {
            if (this.framesCurrent < this.framesMax - 1) {
                this.framesCurrent++;
            } else {
                // If it's the ultimate blast phase, loop it a few times
                if (this.isUltimate && this.ultimateLoopCount < 4) {
                    this.framesCurrent = 5; // Restart from blast frame
                    this.ultimateLoopCount++;
                } else {
                    this.framesCurrent = 0;
                    this.ultimateLoopCount = 0;
                    
                    // Reset action states when animation completes
                    this.isUltimate = false;
                    if (this.isAttacking) this.isAttacking = false;
                }
            }
        }
    }

    update() {
        this.draw();
        this.animateFrames();
    }
}

class Fighter extends Sprite {
    constructor({
        position,
        velocity,
        color = 'red',
        frames = [],
        scale = 1,
        offset = { x: 0, y: 0 },
        sprites,
        attackBox = { offset: {}, width: undefined, height: undefined },
        shouldMirror = false
    }) {
        super({
            position,
            frames,
            scale,
            offset,
            shouldMirror
        });

        this.velocity = velocity;
        this.width = 60; // Better width for characters
        this.height = 150;
        this.lastKey;
        this.attackBox = {
            position: {
                x: this.position.x,
                y: this.position.y
            },
            offset: attackBox.offset,
            width: attackBox.width,
            height: attackBox.height
        };
        this.color = color;
        this.isAttacking = false;
        this.health = 100;
        this.mana = 0;
        this.sprites = sprites;
        this.dead = false;

        // Preload all frames for all animations
        for (const sprite in this.sprites) {
            if (this.sprites[sprite] && this.sprites[sprite].frames) {
                this.sprites[sprite].images = this.sprites[sprite].frames.map(src => {
                    const img = new Image();
                    img.src = src;
                    return img;
                });
            } else {
                this.sprites[sprite].images = [];
            }
        }

        // Set initial animation to idle if available
        if (this.sprites.idle && this.sprites.idle.images.length > 0) {
            this.frames = this.sprites.idle.images;
            this.framesMax = this.frames.length;
        }
    }

    update() {
        this.draw();
        if (!this.dead) this.animateFrames();

        // Dynamic mirroring: Face the opponent
        // Assumption: Original images face RIGHT
        if (typeof player !== 'undefined' && typeof enemy !== 'undefined') {
            const opponent = this === player ? enemy : player;
            // Face each other based on center points
            const myCenter = this.position.x + this.width / 2;
            const opponentCenter = opponent.position.x + opponent.width / 2;
            this.shouldMirror = myCenter > opponentCenter;
        }

        // Dynamic attack box size
        if (this.isUltimate && this.framesCurrent >= 5) {
            this.attackBox.width = 600; // Large blast hit area
            this.attackBox.height = 100;
            this.attackBox.offset.y = 20; // Center it better
        } else {
            this.attackBox.width = 160;
            this.attackBox.height = 50;
            this.attackBox.offset.y = 50;
        }

        // Attack box positioning
        if (this.shouldMirror) {
            // Facing Left
            this.attackBox.position.x = this.position.x - this.attackBox.width;
        } else {
            // Facing Right
            this.attackBox.position.x = this.position.x + this.width;
        }
        this.attackBox.position.y = this.position.y + this.attackBox.offset.y;

        // Draw attack box for debugging (optional)
        // ctx.fillRect(this.attackBox.position.x, this.attackBox.position.y, this.attackBox.width, this.attackBox.height)

        this.position.x += this.velocity.x;
        this.position.y += this.velocity.y;

        // Screen boundaries (Map edges)
        if (this.position.x < 0) {
            this.position.x = 0;
        } else if (this.position.x + this.width > canvas.width) {
            this.position.x = canvas.width - this.width;
        }

        // Gravity logic
        if (this.position.y + this.height + this.velocity.y >= canvas.height - 60) {
            this.velocity.y = 0;
            this.position.y = canvas.height - 60 - this.height;
        } else {
            this.velocity.y += gravity;
        }
    }

    attack() {
        if (this.dead || this.isUltimate) return;
        this.switchSprite('attack1');
        this.isAttacking = true;
    }

    ultimate() {
        if (this.dead || this.isAttacking || this.isUltimate) return false;
        if (this.mana >= 100) {
            this.switchSprite('ultimate');
            this.isUltimate = true;
            this.mana = 0;
            return true;
        }
        return false;
    }

    takeHit() {
        this.health -= 20;
        // Mana gain when taking hit
        this.mana = Math.min(100, this.mana + 10);
        
        if (this.health <= 0) {
            if (this.sprites.death.images.length > 0) {
                this.switchSprite('death');
            } else {
                this.dead = true;
            }
        } else {
            if (this.sprites.takeHit.images.length > 0) {
                this.switchSprite('takeHit');
            }
        }
    }

    switchSprite(sprite) {
        // If dead, don't change animation unless it's death animation
        if (this.sprites.death.images.length > 0 && this.frames === this.sprites.death.images && this.framesCurrent === this.sprites.death.images.length - 1) {
            this.dead = true;
            return;
        }

        // Overriding all other animations with the ultimate animation
        if (
            this.isUltimate &&
            this.sprites.ultimate?.images.length > 0 &&
            this.frames === this.sprites.ultimate.images &&
            this.framesCurrent < this.sprites.ultimate.images.length - 1
        )
            return;

        // Overriding all other animations with the attack animation
        if (
            this.isAttacking &&
            this.sprites.attack1.images.length > 0 &&
            this.frames === this.sprites.attack1.images &&
            this.framesCurrent < this.sprites.attack1.images.length - 1
        )
            return;

        // Override when fighter gets hit
        if (
            this.sprites.takeHit.images.length > 0 &&
            this.frames === this.sprites.takeHit.images &&
            this.framesCurrent < this.sprites.takeHit.images.length - 1
        )
            return;

        if (this.sprites[sprite] && this.sprites[sprite].images.length > 0 && this.frames !== this.sprites[sprite].images) {
            this.frames = this.sprites[sprite].images;
            this.framesMax = this.sprites[sprite].images.length;
            this.framesCurrent = 0;
        }
    }
}

const CHARACTER_DATA = {
    goku: {
        scale: 2.5,
        offset: { x: 0, y: 0 },
        sprites: {
            idle: { frames: ['assets/goku/idle1.png', 'assets/goku/idle2.png', 'assets/goku/idle3.png', 'assets/goku/idle4.png'] },
            run: { frames: ['assets/goku/run1.png', 'assets/goku/run2.png', 'assets/goku/run3.png', 'assets/goku/run4.png', 'assets/goku/run5.png', 'assets/goku/run6.png', 'assets/goku/run7.png'] },
            jump: { frames: ['assets/goku/jump1.png', 'assets/goku/jump2.png'] },
            fall: { frames: ['assets/goku/jump3.png'] },
            attack1: { frames: ['assets/goku/attack1.png', 'assets/goku/attack2.png', 'assets/goku/attack3.png', 'assets/goku/attack4.png'] },
            ultimate: { frames: ['assets/goku/charge.png', 'assets/goku/charge2.png', 'assets/goku/charge3.png', 'assets/goku/launch1.png', 'assets/goku/launch2.png', 'assets/goku/blast1.png', 'assets/goku/blast2.png', 'assets/goku/blast3.png', 'assets/goku/blast4.png'] },
            takeHit: { frames: [] },
            death: { frames: [] }
        },
        attackBox: { offset: { x: 100, y: 50 }, width: 160, height: 50 }
    },
    frieza: {
        scale: 2.5,
        offset: { x: 50, y: 0 },
        sprites: {
            idle: { frames: ['assets/frieza/idle1.png', 'assets/frieza/idle2.png', 'assets/frieza/idle3.png', 'assets/frieza/idle4.png'] },
            run: { frames: ['assets/frieza/run1.png', 'assets/frieza/run2.png', 'assets/frieza/run3.png', 'assets/frieza/run4.png', 'assets/frieza/run5.png', 'assets/frieza/run6.png', 'assets/frieza/run7.png'] },
            jump: { frames: ['assets/frieza/jump1.png', 'assets/frieza/jump2.png'] },
            fall: { frames: ['assets/frieza/jump3.png'] },
            attack1: { frames: ['assets/frieza/attack1.png', 'assets/frieza/attack2.png', 'assets/frieza/attack3.png'] },
            ultimate: { frames: [] },
            takeHit: { frames: [] },
            death: { frames: [] }
        },
        attackBox: { offset: { x: -170, y: 50 }, width: 170, height: 50 }
    },
    buu: {
        scale: 2.5,
        offset: { x: 0, y: 0 },
        sprites: {
            idle: { frames: ['assets/buu/idle1.png', 'assets/buu/idle2.png', 'assets/buu/idle3.png', 'assets/buu/idle4.png'] },
            run: { frames: ['assets/buu/run1.png', 'assets/buu/run2.png', 'assets/buu/run3.png', 'assets/buu/run4.png', 'assets/buu/run5.png', 'assets/buu/run6.png', 'assets/buu/run7.png'] },
            jump: { frames: ['assets/buu/jump1.png', 'assets/buu/jump2.png'] },
            fall: { frames: ['assets/buu/jump3.png'] },
            attack1: { frames: [] }, // User hasn't provided attack frames yet
            ultimate: { frames: [] },
            takeHit: { frames: [] },
            death: { frames: [] }
        },
        attackBox: { offset: { x: 100, y: 50 }, width: 160, height: 50 }
    },
    gohan: {
        scale: 2.5,
        offset: { x: 0, y: 0 },
        sprites: {
            idle: { frames: ['assets/gohan/idle1.png', 'assets/gohan/idle2.png', 'assets/gohan/idle3.png', 'assets/gohan/idle4.png'] },
            run: { frames: ['assets/gohan/run1.png', 'assets/gohan/run2.png', 'assets/gohan/run3.png', 'assets/gohan/run4.png', 'assets/gohan/run5.png', 'assets/gohan/run6.png', 'assets/gohan/run7.png'] },
            jump: { frames: ['assets/gohan/jump1.png', 'assets/gohan/jump2.png'] },
            fall: { frames: ['assets/gohan/jump3.png'] },
            attack1: { frames: ['assets/gohan/attack.png', 'assets/gohan/attack2.png', 'assets/gohan/attack3.png'] },
            ultimate: { frames: [] },
            takeHit: { frames: [] },
            death: { frames: [] }
        },
        attackBox: { offset: { x: 100, y: 50 }, width: 160, height: 50 }
    },
    maginbuu: {
        scale: 2.5,
        offset: { x: 0, y: 0 },
        sprites: {
            idle: { frames: ['assets/maginbuu/idle1.png', 'assets/maginbuu/idle2.png', 'assets/maginbuu/idle3.png', 'assets/maginbuu/idle4.png'] },
            run: { frames: ['assets/maginbuu/run1.png', 'assets/maginbuu/run2.png', 'assets/maginbuu/run3.png', 'assets/maginbuu/run4.png', 'assets/maginbuu/run5.png', 'assets/maginbuu/run6.png', 'assets/maginbuu/run7.png'] },
            jump: { frames: ['assets/maginbuu/jump1.png', 'assets/maginbuu/jump2.png'] },
            fall: { frames: ['assets/maginbuu/jump3.png'] },
            attack1: { frames: ['assets/maginbuu/attack.png', 'assets/maginbuu/attack2.png', 'assets/maginbuu/attack3.png'] },
            ultimate: { frames: [] },
            takeHit: { frames: [] },
            death: { frames: [] }
        },
        attackBox: { offset: { x: 100, y: 50 }, width: 160, height: 50 }
    },
    piccolo: {
        scale: 2.5,
        offset: { x: 0, y: 0 },
        sprites: {
            idle: { frames: ['assets/piccolo/idle1.png', 'assets/piccolo/idle2.png', 'assets/piccolo/idle3.png', 'assets/piccolo/idle4.png'] },
            run: { frames: ['assets/piccolo/run1.png', 'assets/piccolo/run2.png', 'assets/piccolo/run3.png', 'assets/piccolo/run4.png', 'assets/piccolo/run5.png', 'assets/piccolo/run6.png', 'assets/piccolo/run7.png'] },
            jump: { frames: ['assets/piccolo/jump1.png', 'assets/piccolo/jump2.png'] },
            fall: { frames: ['assets/piccolo/jump3.png'] },
            attack1: { frames: ['assets/piccolo/attack.png', 'assets/piccolo/attack2.png', 'assets/piccolo/attack3.png'] },
            ultimate: { frames: [] },
            takeHit: { frames: [] },
            death: { frames: [] }
        },
        attackBox: { offset: { x: 100, y: 50 }, width: 160, height: 50 }
    },
    cell: {
        scale: 2.5,
        offset: { x: 0, y: 0 },
        sprites: {
            idle: { frames: ['assets/cell/idle1.png', 'assets/cell/idle2.png', 'assets/cell/idle3.png', 'assets/cell/idle4.png'] },
            run: { frames: ['assets/cell/run1.png', 'assets/cell/run2.png', 'assets/cell/run3.png', 'assets/cell/run4.png', 'assets/cell/run5.png', 'assets/cell/run6.png', 'assets/cell/run7.png'] },
            jump: { frames: ['assets/cell/jump1.png', 'assets/cell/jump2.png'] },
            fall: { frames: ['assets/cell/jump3.png'] },
            attack1: { frames: ['assets/cell/attack.png', 'assets/cell/attack2.png', 'assets/cell/attack3.png'] },
            ultimate: { frames: [] },
            takeHit: { frames: [] },
            death: { frames: [] }
        },
        attackBox: { offset: { x: 100, y: 50 }, width: 160, height: 50 }
    },
    vegeta: {
        scale: 2.5,
        offset: { x: 0, y: 0 },
        sprites: {
            idle: { frames: ['assets/vegeta/idle1.png', 'assets/vegeta/idle2.png', 'assets/vegeta/idle3.png', 'assets/vegeta/idle4.png'] },
            run: { frames: ['assets/vegeta/run1.png', 'assets/vegeta/run2.png', 'assets/vegeta/run3.png', 'assets/vegeta/run4.png', 'assets/vegeta/run5.png', 'assets/vegeta/run6.png', 'assets/vegeta/run7.png'] },
            jump: { frames: ['assets/vegeta/jump1.png', 'assets/vegeta/jump2.png'] },
            fall: { frames: ['assets/vegeta/jump3.png'] },
            attack1: { frames: ['assets/vegeta/attack.png', 'assets/vegeta/attack2.png', 'assets/vegeta/attack3.png'] },
            ultimate: { frames: [] },
            takeHit: { frames: [] },
            death: { frames: [] }
        },
        attackBox: { offset: { x: 100, y: 50 }, width: 160, height: 50 }
    },
    krillin: {
        scale: 2.5,
        offset: { x: 0, y: 0 },
        sprites: {
            idle: { frames: ['assets/krillin/idle1.png', 'assets/krillin/idle2.png', 'assets/krillin/idle3.png', 'assets/krillin/idle4.png'] },
            run: { frames: ['assets/krillin/run1.png', 'assets/krillin/run2.png', 'assets/krillin/run3.png', 'assets/krillin/run4.png', 'assets/krillin/run5.png', 'assets/krillin/run6.png', 'assets/krillin/run7.png'] },
            jump: { frames: ['assets/krillin/jump1.png', 'assets/krillin/jump2.png'] },
            fall: { frames: ['assets/krillin/jump3.png'] },
            attack1: { frames: ['assets/krillin/attack.png', 'assets/krillin/attack2.png', 'assets/krillin/attack3.png'] },
            ultimate: { frames: [] },
            takeHit: { frames: [] },
            death: { frames: [] }
        },
        attackBox: { offset: { x: 100, y: 50 }, width: 160, height: 50 }
    },
    android18: {
        scale: 2.5,
        offset: { x: 0, y: 0 },
        sprites: {
            idle: { frames: ['assets/android18/idle1.png', 'assets/android18/idle2.png', 'assets/android18/idle3.png', 'assets/android18/idle4.png'] },
            run: { frames: ['assets/android18/run1.png', 'assets/android18/run2.png', 'assets/android18/run3.png', 'assets/android18/run4.png', 'assets/android18/run5.png', 'assets/android18/run6.png', 'assets/android18/run7.png'] },
            jump: { frames: ['assets/android18/jump1.png', 'assets/android18/jump2.png'] },
            fall: { frames: ['assets/android18/jump3.png'] },
            attack1: { frames: ['assets/android18/attack.png', 'assets/android18/attack2.png', 'assets/android18/attack3.png'] },
            ultimate: { frames: [] },
            takeHit: { frames: [] },
            death: { frames: [] }
        },
        attackBox: { offset: { x: 100, y: 50 }, width: 160, height: 50 }
    },
    broly: {
        scale: 2.5,
        offset: { x: 0, y: 0 },
        sprites: {
            idle: { frames: ['assets/broly/idle1.png', 'assets/broly/idle2.png', 'assets/broly/idle3.png', 'assets/broly/idle4.png'] },
            run: { frames: ['assets/broly/run1.png', 'assets/broly/run2.png', 'assets/broly/run3.png', 'assets/broly/run4.png', 'assets/broly/run5.png', 'assets/broly/run6.png', 'assets/broly/run7.png'] },
            jump: { frames: ['assets/broly/jump1.png', 'assets/broly/jump2.png'] },
            fall: { frames: ['assets/broly/jump3.png'] },
            attack1: { frames: ['assets/broly/attack.png', 'assets/broly/attack2.png', 'assets/broly/attack3.png'] },
            ultimate: { frames: [] },
            takeHit: { frames: [] },
            death: { frames: [] }
        },
        attackBox: { offset: { x: 100, y: 50 }, width: 160, height: 50 }
    }
};

let player;
let enemy;
let isGameStarted = false;
let isPaused = false;
let selectedCharacter = 'goku';
let selectedCharacterP2 = 'frieza';
let selectedMap = 'assets/background/bg1.jpg';

// Audio setup
const selectionMusic = new Audio('assets/background%20music/DBZ-%20Background%20Music%201.mp3');
selectionMusic.loop = true;
selectionMusic.volume = 0.5;

const battleMusic = new Audio('assets/background%20music/DBZ-%20Background%20Music%201.mp3'); // Placeholder - Update with new battlefield music later
battleMusic.loop = true;
battleMusic.volume = 0.5;

function initGame() {
    // Switch music
    selectionMusic.pause();
    selectionMusic.currentTime = 0;
    battleMusic.play().catch(err => console.log("Battle music play blocked."));
    
    // Update background image
    background.frames = [new Image()];
    background.frames[0].src = selectedMap;
    background.framesMax = 1;
    background.framesCurrent = 0;

    isPaused = false;
    document.querySelector('#pause-menu').style.display = 'none';
    
    player = new Fighter({
        position: { x: 100, y: 0 },
        velocity: { x: 0, y: 0 },
        ...CHARACTER_DATA[selectedCharacter]
    });

    enemy = new Fighter({
        position: { x: 800, y: 100 },
        velocity: { x: 0, y: 0 },
        color: 'blue',
        ...CHARACTER_DATA[selectedCharacterP2]
    });

    isGameStarted = true;
    document.querySelector('#selection-screen').style.display = 'none';
    document.querySelector('#ui-container').style.display = 'flex';
    decreaseTimer();
}

// Character Selection UI Event Listener
document.querySelectorAll('.char-card').forEach(card => {
    card.addEventListener('click', () => {
        const char = card.dataset.char;
        const playerNum = card.dataset.player;

        // Update visual selection for the specific player track
        document.querySelectorAll(`.char-card[data-player="${playerNum}"]`).forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');

        // Update logic selection and name display
        if (playerNum === '1') {
            selectedCharacter = char;
            document.getElementById('p1-name').innerText = char.toUpperCase();
        } else {
            selectedCharacterP2 = char;
            document.getElementById('p2-name').innerText = char.toUpperCase();
        }
    });
});

// Scroll Button Logic
document.querySelectorAll('.scroll-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const playerNum = btn.dataset.player;
        const direction = btn.classList.contains('left') ? -1 : 1;
        const track = document.querySelector(`.character-track[data-player="${playerNum}"]`);
        
        if (track) {
            const scrollAmount = 120; // card width + gap
            track.scrollBy({
                left: direction * scrollAmount,
                behavior: 'smooth'
            });
        }
    });
});

document.querySelectorAll('.map-card').forEach(card => {
    card.addEventListener('click', () => {
        const mapPath = card.dataset.map;

        // Update visual selection
        document.querySelectorAll('.map-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');

        // Update logic selection
        selectedMap = mapPath;
    });
});

document.querySelector('#start-btn').addEventListener('click', () => {
    initGame();
});

function togglePause() {
    if (!isGameStarted || gameEnded) return;
    
    isPaused = !isPaused;
    const pauseMenu = document.querySelector('#pause-menu');
    
    if (isPaused) {
        pauseMenu.style.display = 'flex';
        battleMusic.pause();
        clearTimeout(timerId);
    } else {
        pauseMenu.style.display = 'none';
        battleMusic.play();
        decreaseTimer();
    }
}

document.querySelector('#resume-btn').addEventListener('click', () => {
    togglePause();
});

document.querySelector('#main-menu-btn').addEventListener('click', () => {
    isPaused = false;
    isGameStarted = false;
    gameEnded = false;
    timer = 60;
    
    battleMusic.pause();
    battleMusic.currentTime = 0;
    selectionMusic.play().catch(err => console.log("Selection music play blocked."));
    
    document.querySelector('#pause-menu').style.display = 'none';
    document.querySelector('#ui-container').style.display = 'none';
    document.querySelector('#selection-screen').style.display = 'flex';
    document.querySelector('#timer').style.display = 'flex';
    document.querySelector('#timer').innerHTML = timer;
    
    // Reset health bars
    if (document.querySelector('#p1-health')) document.querySelector('#p1-health').style.width = '100%';
    if (document.querySelector('#p2-health')) document.querySelector('#p2-health').style.width = '100%';
    if (document.querySelector('#p1-mana')) document.querySelector('#p1-mana').style.width = '0%';
    if (document.querySelector('#p2-mana')) document.querySelector('#p2-mana').style.width = '0%';
});

document.querySelector('#volume-slider').addEventListener('input', (e) => {
    selectionMusic.volume = e.target.value;
    battleMusic.volume = e.target.value;
});

// Start selection music on first interaction
window.addEventListener('click', () => {
    if (!isGameStarted && selectionMusic.paused) {
        selectionMusic.play().catch(err => console.log("Selection music play blocked."));
    }
}, { once: true });

const keys = {
    a: { pressed: false },
    d: { pressed: false },
    w: { pressed: false },
    j: { pressed: false },
    u: { pressed: false },
    ArrowRight: { pressed: false },
    ArrowLeft: { pressed: false },
    ArrowUp: { pressed: false },
    1: { pressed: false }
};

function rectangularCollision({ rectangle1, rectangle2 }) {
    return (
        rectangle1.attackBox.position.x + rectangle1.attackBox.width >= rectangle2.position.x &&
        rectangle1.attackBox.position.x <= rectangle2.position.x + rectangle2.width &&
        rectangle1.attackBox.position.y + rectangle1.attackBox.height >= rectangle2.position.y &&
        rectangle1.attackBox.position.y <= rectangle2.position.y + rectangle2.height
    );
}

const background = new Sprite({
    position: { x: 0, y: 0 },
    frames: ['assets/background/bg1.jpg'],
    width: canvas.width,
    height: canvas.height
});

function animate() {
    window.requestAnimationFrame(animate);
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!isGameStarted) {
        background.update();
        return;
    }

    if (isPaused) {
        background.draw();
        player.draw();
        enemy.draw();
        return;
    }

    // Screen Shake logic for Ultimate
    let shakeX = 0;
    let shakeY = 0;
    if (player.isUltimate && player.framesCurrent >= 5) {
        shakeX = (Math.random() - 0.5) * 8;
        shakeY = (Math.random() - 0.5) * 8;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    background.update();

    // Floor (slightly wider for shake)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(-50, canvas.height - 60, canvas.width + 100, 60);

    player.update();
    enemy.update();

    ctx.restore();

    // Update Mana Bars
    if (player && document.querySelector('#p1-mana')) document.querySelector('#p1-mana').style.width = player.mana + '%';
    if (enemy && document.querySelector('#p2-mana')) document.querySelector('#p2-mana').style.width = enemy.mana + '%';

    // Reset velocities
    if (player) player.velocity.x = 0;
    if (enemy) enemy.velocity.x = 0;

    // Passive mana gain
    if (player && player.mana < 100) player.mana += 0.05;
    if (enemy && enemy.mana < 100) enemy.mana += 0.05;

    // Player 1 movement
    if (keys.a.pressed && (player.lastKey === 'a' || player.lastKey === 'A')) {
        player.velocity.x = -5;
        player.switchSprite('run');
    } else if (keys.d.pressed && (player.lastKey === 'd' || player.lastKey === 'D')) {
        player.velocity.x = 5;
        player.switchSprite('run');
    } else if (keys.a.pressed) {
        player.velocity.x = -5;
        player.switchSprite('run');
    } else if (keys.d.pressed) {
        player.velocity.x = 5;
        player.switchSprite('run');
    } else {
        player.switchSprite('idle');
    }

    // Player 1 jumping
    if (player.velocity.y < 0) {
        player.switchSprite('jump');
    } else if (player.velocity.y > 0) {
        player.switchSprite('fall');
    }

    // Player 2 movement
    if (keys.ArrowLeft.pressed && enemy.lastKey === 'ArrowLeft') {
        enemy.velocity.x = -5;
        enemy.switchSprite('run');
    } else if (keys.ArrowRight.pressed && enemy.lastKey === 'ArrowRight') {
        enemy.velocity.x = 5;
        enemy.switchSprite('run');
    } else if (keys.ArrowLeft.pressed) {
        enemy.velocity.x = -5;
        enemy.switchSprite('run');
    } else if (keys.ArrowRight.pressed) {
        enemy.velocity.x = 5;
        enemy.switchSprite('run');
    } else {
        enemy.switchSprite('idle');
    }

    // Player 2 jumping
    if (enemy.velocity.y < 0) {
        enemy.switchSprite('jump');
    } else if (enemy.velocity.y > 0) {
        enemy.switchSprite('fall');
    }

    // Detect collision & hit
    if (
        rectangularCollision({ rectangle1: player, rectangle2: enemy }) &&
        player.isAttacking && (player.framesCurrent === 2 || player.framesMax === 1) // Support fallback rectangles
    ) {
        enemy.takeHit();
        player.isAttacking = false;
        if (document.querySelector('#p2-health')) document.querySelector('#p2-health').style.width = enemy.health + '%';
        // Gain mana on hit
        player.mana = Math.min(100, player.mana + 15);
    }

    // Ultimate collision (only during blast frames: index 5 to end)
    if (
        rectangularCollision({ rectangle1: player, rectangle2: enemy }) &&
        player.isUltimate &&
        player.framesCurrent >= 5
    ) {
        enemy.health -= 0.8; // Lower damage per frame since it loops now
        if (document.querySelector('#p2-health')) document.querySelector('#p2-health').style.width = enemy.health + '%';
        if (enemy.health < 0) enemy.health = 0;
    }

    // Player 1 attack reset is now handled in Sprite.animateFrames()

    if (
        rectangularCollision({ rectangle1: enemy, rectangle2: player }) &&
        enemy.isAttacking && (enemy.framesCurrent === 1 || enemy.framesMax === 1)
    ) {
        player.takeHit();
        enemy.isAttacking = false;
        if (document.querySelector('#p1-health')) document.querySelector('#p1-health').style.width = player.health + '%';
    }

    // Player 2 attack reset is now handled in Sprite.animateFrames()

    // End game based on health
    if (enemy.health <= 0 || player.health <= 0) {
        determineWinner({ player, enemy, timerId });
    }
}

let timer = 60;
let timerId;
let gameEnded = false;

function decreaseTimer() {
    if (timer > 0 && !gameEnded) {
        timerId = setTimeout(decreaseTimer, 1000);
        timer--;
        document.querySelector('#timer').innerHTML = timer;
    }

    if (timer === 0 && !gameEnded) {
        determineWinner({ player, enemy, timerId });
    }
}

function determineWinner({ player, enemy, timerId }) {
    clearTimeout(timerId);
    gameEnded = true;
    const timerElement = document.querySelector('#timer');
    timerElement.style.display = 'flex';
    
    if (player.health === enemy.health) {
        timerElement.innerHTML = 'Tie';
    } else if (player.health > enemy.health) {
        timerElement.innerHTML = 'Player 1 Wins';
    } else if (player.health < enemy.health) {
        timerElement.innerHTML = 'Player 2 Wins';
    }
}

// decreaseTimer(); // Now called in initGame()
animate();

window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();

    if (key === 'escape') {
        togglePause();
        return;
    }

    if (gameEnded || !isGameStarted || isPaused) return;

    switch (key) {
        case 'd':
            keys.d.pressed = true;
            player.lastKey = 'd';
            break;
        case 'a':
            keys.a.pressed = true;
            player.lastKey = 'a';
            break;
        case 'w':
            if (player.velocity.y === 0) {
                player.velocity.y = -20;
            }
            keys.w.pressed = true;
            break;
        case 'j':
            player.attack();
            keys.j.pressed = true;
            break;
        case 'u':
            player.ultimate();
            keys.u.pressed = true;
            break;

        case 'arrowright':
            keys.ArrowRight.pressed = true;
            enemy.lastKey = 'ArrowRight';
            break;
        case 'arrowleft':
            keys.ArrowLeft.pressed = true;
            enemy.lastKey = 'ArrowLeft';
            break;
        case 'arrowup':
            if (enemy.velocity.y === 0) {
                enemy.velocity.y = -20;
            }
            keys.ArrowUp.pressed = true;
            break;
        case '1':
            enemy.attack();
            keys['1'].pressed = true;
            break;
    }
});

window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    switch (key) {
        case 'd':
            keys.d.pressed = false;
            break;
        case 'a':
            keys.a.pressed = false;
            break;
        case 'w':
            keys.w.pressed = false;
            break;
        case 'j':
            keys.j.pressed = false;
            break;
        case 'u':
            keys.u.pressed = false;
            break;

        case 'arrowright':
            keys.ArrowRight.pressed = false;
            break;
        case 'arrowleft':
            keys.ArrowLeft.pressed = false;
            break;
        case 'arrowup':
            keys.ArrowUp.pressed = false;
            break;
        case '1':
            keys['1'].pressed = false;
            break;
    }
});

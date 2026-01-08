// ===== スーパー黒豚サウナ (Super Kurobuta Sauna) =====
// Ver 3.0: 5 Stages, Save System, New Enemies

const SCREEN_WIDTH = 800;
const SCREEN_HEIGHT = 450;
const TILE_SIZE = 40;

// Retro Colors
const COLORS = {
    BLACK_PIG: '#2d2d2d',
    RED_PIG: '#e62e00',
    BLUE_PIG: '#0066cc',
    GROUND: '#c04000',
    GROUND_DARK: '#5a2e0a',
    SKY: '#6b8cff',
    ENEMY_LOUD: '#660066', // Loud Talker
    ENEMY_PHONE: '#333333', // Phone Zombie
    ENEMY_NOTIF: '#ff00ff', // Notification
    BOSS: '#ff0000',
    ITEM_CHAIR: '#ffffff' // Totonoi Chair (Star)
};

// Canvas Setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = SCREEN_WIDTH;
canvas.height = SCREEN_HEIGHT;

// Audio Context
let audioCtx = null;
let bgmPlaying = false;

// Game State
let gameState = 'title'; // title, playing, gameover, win, ending
let currentStage = 0;
let maxUnlockedStage = 0;
let score = 0;
let coins = 0;

// Entities
let player;
let blocks = [];
let zones = [];
let items = [];
let enemies = [];
let projectiles = [];
let boss = null;
let camera;

// Keys
const keys = {};

// Levels
// P: Player, X: Ground, S: Sauna, W: Water, R: Rest, G: Goal
// F: Fire Stone, B: Blue Bucket, C: Coin
// 1: Loud Enemy, 2: Phone Enemy, 3: Notification Spawner
// *: Totonoi Chair (Invincible)
// K: Boss King (Stage 5 only)
const LEVELS = [
    // Stage 1: Entrance (Tutorial) - EASIER
    [
        "____________________________________________________________________________________________________",
        "____________________________________________________________________________________________________",
        "__________________________CCC_______________________________________________________________________",
        "________________________XXXXXXX_______________________________________________________G_____________",
        "P_______________________________________1_______________________*_____________________R_____________",
        "XXXXX___________XXXXX_________________XXXXX___________________XXXXX__________________XXXX___________",
        "XXXXX___________XXXXX_______1_______________________F________________________________XXXX___________",
        "XXXXX___________XXXXX_____XXXXX___________________XXXXX_____________________S___W____XXXX___________",
        "XXXXXXXXXXXXXXXXXXXXX_____XXXXX___________________XXXXX_____________________X___X____XXXXXXXXXXXXXXX"
    ],
    // Stage 2: Commute (Moving Enemies)
    [
        "________________________________________________________________________________________________________________________",
        "________________________________________________________________________________________________________________________",
        "________________________________C__________C_____________________________________2______________________________________",
        "_______________________________XXX________XXX__________________________________XXXXX___________________________G________",
        "P________1___________________________________________1______1___________________________3______________________R________",
        "XXX____XXXXX_________B_____________________________XXXXX__XXXXX_______________________XXXXX___________________XXX_______",
        "XXX____XXXXX_______XXXXX__________________________________________F___________________________________S___W_____XXX_______",
        "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX__________XXXXXXXXXXXXXXXXXXXXXXXXXXXX______XXXXXXXXXXXXXXXXXXXXXXX___X___X_____XXXXXXXX"
    ],
    // Stage 3: Relationships (Complex) - FIX (Added Platform)
    [
        "__________________________________________________________________________________________________________________________________",
        "_______________________________________________________3__________________________________________________________________________",
        "P___________________2__________2_____________________XXXXX__________________________________*_____________XXXXXXX____________G________",
        "XXX____1__________XXXXX______XXXXX________________________________1______1________________XXXXX__________________________R________",
        "XXX__XXXXX__________________________________B___________________XXXXX__XXXXX____________________________________________XXX_______",
        "XXX__XXXXX________________________________XXXXX_______________________________________________________S___W_____________XXX_______",
        "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX__XXXXXXXXXXXX__XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX__XXXXXXXXXXXXXXX_____________XXXXXXXXXX"
    ],
    // Stage 4: Corporate Slave (Gimmicks) - EASED
    [
        "____________________________________________________________________________________________________________________________________________________",
        "____________________________________________________________________________________________________________________________________________________",
        "P_______F_____________B_____________F_____________B________________________________________________________________________________________G________",
        "XXX___XXXXX_________XXXXX_________XXXXX_________XXXXX__________2_______2_______2___________________________________________________________R________",
        "XXX___________1_____________1_____________1__________________XXXXX___XXXXX___XXXXX___________3_______3_______3____________________________XXX_______",
        "XXX_________XXXXX_________XXXXX_________XXXXX______________________________________________XXXXX___XXXXX___XXXXX__________S___W______XXXXXXXX_____",
        "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX____________________________________XXXXX___XXXXX___XXXXX______XXXXXXXXXXXXXXX___________XXXXXXXXXX"
    ],
    // Stage 5: Ultimate Sauna (Boss)
    [
        "____________________________________________________________________________________________________________________________________________________",
        "____________________________________________________________________________________________________________________________________________________",
        "____________________________________________________________________________________________________________________________________________________",
        "P__________*___________F___________B________________________________________________K_______________________________________________________________",
        "XXX______XXXXX_______XXXXX_______XXXXX_________1__________1_______________________XXXXX_____________________________________________________________",
        "XXX______XXXXX_______XXXXX_______XXXXX_______XXXXX______XXXXX_____________________XXXXX_____________________________________________________________",
        "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX_______XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX_______XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
    ]
];


// --- System Functions ---

function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}

function saveGame() {
    const data = {
        maxUnlockedStage: maxUnlockedStage,
        score: score, // Optional: save high score
        coins: coins
    };
    localStorage.setItem('kurobuta_save', JSON.stringify(data));
}

function loadGame() {
    const data = localStorage.getItem('kurobuta_save');
    if (data) {
        const parsed = JSON.parse(data);
        maxUnlockedStage = parsed.maxUnlockedStage || 0;
        // score = parsed.score || 0; // Don't reload score mid-session usually, or maybe Keep it?
        // coins = parsed.coins || 0;
    }
}

function startBGM() {
    if (bgmPlaying) return;
    initAudio();
    bgmPlaying = true;
    // Simple loop
    const melody = [261.63, 329.63, 392.00, 523.25, 392.00, 329.63, 261.63, 196.00];
    let noteIdx = 0;
    const playNote = () => {
        if (!bgmPlaying) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = 'square';
        osc.frequency.setValueAtTime(melody[noteIdx % melody.length], audioCtx.currentTime);
        gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
        noteIdx++;
        setTimeout(playNote, 150);
    }
    playNote();
}

function playSound(type) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;

    if (type === 'jump') {
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.linearRampToValueAtTime(300, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
    }
    // ... other sounds
}

// --- Classes ---

class Entity {
    constructor(x, y, w, h) {
        this.x = x;
        this.y = y;
        this.width = w;
        this.height = h;
        this.vx = 0;
        this.vy = 0;
        this.markedForDeletion = false;
    }
    checkCollision(other) {
        return (this.x < other.x + other.width && this.x + this.width > other.x &&
            this.y < other.y + other.height && this.y + this.height > other.y);
    }
    draw(ctx, cx, cy) { }
    update() { }
}

class Player extends Entity {
    constructor(x, y) {
        super(x, y, 30, 30);
        this.hp = 3;
        this.mode = 'normal';
        this.speed = 4;
        this.jumpPower = -12;
        this.onGround = false;
        this.jumpCount = 0;
        this.invincibleTimer = 0;
        this.starTimer = 0; // Totonoi Chair Invincibility
        this.facingRight = true;
        this.spacePressed = false;
    }

    update() {
        if (keys['ArrowRight']) { this.vx = this.speed; this.facingRight = true; }
        else if (keys['ArrowLeft']) { this.vx = -this.speed; this.facingRight = false; }
        else { this.vx = 0; }

        // Triple Jump Logic
        if (keys['Space']) {
            if (!this.spacePressed) {
                if (this.onGround || this.jumpCount < 3) { // Allow 3 jumps
                    this.vy = this.jumpPower;
                    if (!this.onGround) {
                        this.vy = this.jumpPower * 0.9; // Air jumps
                    }
                    this.jumpCount++;
                    this.onGround = false;
                    playSound('jump');
                }
                this.spacePressed = true;
            }
        } else {
            this.spacePressed = false;
        }

        if (keys['KeyZ']) {
            this.attack();
            keys['KeyZ'] = false;
        }

        this.vy += 0.6;
        this.y += this.vy;
        this.x += this.vx;

        // Collision
        this.onGround = false;
        for (let b of blocks) {
            if (this.checkCollision(b)) {
                // ... same AABB logic ...
                const ox = (this.width + b.width) / 2 - Math.abs((this.x + this.width / 2) - (b.x + b.width / 2));
                const oy = (this.height + b.height) / 2 - Math.abs((this.y + this.height / 2) - (b.y + b.height / 2));
                if (ox < oy) {
                    if (this.x < b.x) this.x = b.x - this.width; else this.x = b.x + b.width;
                    this.vx = 0;
                } else {
                    if (this.y < b.y) {
                        this.y = b.y - this.height;
                        this.onGround = true;
                        this.vy = 0;
                        this.jumpCount = 0;
                    } else {
                        this.y = b.y + b.height;
                        this.vy = 0;
                    }
                }
            }
        }

        if (this.invincibleTimer > 0) this.invincibleTimer--;
        if (this.starTimer > 0) this.starTimer--;

        if (this.y > SCREEN_HEIGHT + 100) this.takeDamage(999);
    }

    attack() {
        if (this.mode === 'red') {
            const vx = this.facingRight ? 8 : -8;
            projectiles.push(new Projectile(this.x, this.y, vx, 0, 'fire'));
        } else if (this.mode === 'blue') {
            const vx = this.facingRight ? 5 : -5;
            projectiles.push(new Projectile(this.x, this.y, vx, -5, 'water'));
        }
    }

    takeDamage(amount) {
        if (this.invincibleTimer > 0 || this.starTimer > 0) return;

        if (this.mode !== 'normal') {
            this.mode = 'normal';
            this.invincibleTimer = 60;
        } else {
            this.hp -= amount;
            this.invincibleTimer = 60;
        }

        // Shake
        canvas.style.transform = `translate(${Math.random() * 10 - 5}px, ${Math.random() * 10 - 5}px)`;
        setTimeout(() => canvas.style.transform = 'translate(0,0)', 200);
    }

    transform(type) {
        if (type === 'star') {
            this.starTimer = 600; // 10 sec (60fps)
            // Music change?
        } else {
            this.mode = type;
            score += 1000;
        }
    }

    draw(ctx, cx, cy) {
        if (this.invincibleTimer > 0 && Math.floor(Date.now() / 50) % 2 === 0) return;

        // Star effect color cycle
        let color = COLORS.BLACK_PIG;
        if (this.starTimer > 0) {
            const rainbow = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
            color = rainbow[Math.floor(Date.now() / 50) % rainbow.length];
        } else {
            if (this.mode === 'red') color = COLORS.RED_PIG;
            if (this.mode === 'blue') color = COLORS.BLUE_PIG;
        }

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(this.x - cx + 15, this.y - cy + 15, 15, 0, Math.PI * 2);
        ctx.fill();

        // Ears (Darker for visibility, shorter)
        ctx.fillStyle = COLORS.BLACK_PIG;
        ctx.beginPath();
        // Left Ear
        ctx.moveTo(this.x - cx + 5, this.y - cy + 5);
        ctx.lineTo(this.x - cx + 2, this.y - cy - 2); // Shorter
        ctx.lineTo(this.x - cx + 12, this.y - cy + 2);
        // Right Ear
        ctx.moveTo(this.x - cx + 25, this.y - cy + 5);
        ctx.lineTo(this.x - cx + 28, this.y - cy - 2); // Shorter
        ctx.lineTo(this.x - cx + 18, this.y - cy + 2);
        ctx.fill();
        ctx.stroke();

        // Face detail
        ctx.fillStyle = 'white';
        ctx.beginPath(); ctx.arc(this.x - cx + 22, this.y - cy + 10, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'black';
        ctx.beginPath(); ctx.arc(this.x - cx + (this.facingRight ? 24 : 20), this.y - cy + 10, 2, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '#ffaaaa';
        ctx.beginPath(); ctx.ellipse(this.x - cx + (this.facingRight ? 25 : 5), this.y - cy + 20, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
}

class Enemy extends Entity {
    constructor(x, y, type) {
        super(x, y, 30, 30);
        this.type = type; // 1: Loud, 2: Phone, 3: Notify
        this.hp = 1;
        this.startX = x;
        this.vx = -2;
        this.timer = 0;

        if (this.type === '2') { this.vx = 0; } // Phone stationary
        if (this.type === '3') { this.vx = -3; this.amplitude = 50; } // Notify flying
    }

    update() {
        if (this.type === '1') {
            this.x += this.vx;
            if (Math.abs(this.x - this.startX) > 100) this.vx *= -1;
        }
        else if (this.type === '2') {
            this.timer++;
            if (this.timer > 120) {
                // Shoot notification
                projectiles.push(new Projectile(this.x, this.y, -3, 0, 'notify_bullet'));
                this.timer = 0;
            }
        }
        else if (this.type === '3') {
            this.x += this.vx;
            this.y = this.startY + Math.sin(this.x * 0.05) * this.amplitude;
        }
    }

    draw(ctx, cx, cy) {
        const x = this.x - cx;
        const y = this.y - cy;

        if (this.type === '1') ctx.fillStyle = COLORS.ENEMY_LOUD;
        if (this.type === '2') ctx.fillStyle = COLORS.ENEMY_PHONE;
        if (this.type === '3') ctx.fillStyle = COLORS.ENEMY_NOTIF;

        ctx.fillRect(x, y, this.width, this.height);
        ctx.fillStyle = 'white';
        ctx.font = '10px Arial';
        ctx.fillText(this.type === '1' ? '🗣️' : (this.type === '2' ? '📱' : '🔔'), x + 5, y + 20);
    }
}

class Boss extends Entity {
    constructor(x, y) {
        super(x, y, 60, 60);
        this.hp = 10;
        this.maxHp = 10;
        this.timer = 0;
    }
    update() {
        this.timer++;
        if (this.timer > 100) {
            projectiles.push(new Projectile(this.x, this.y + 20, -5, 0, 'heatwave'));
            this.timer = 0;
        }
    }
    draw(ctx, cx, cy) {
        ctx.fillStyle = COLORS.BOSS;
        ctx.fillRect(this.x - cx, this.y - cy, this.width, this.height);
        ctx.fillStyle = 'white';
        ctx.fillText('KING', this.x - cx, this.y - cy - 5);
    }
}

class Projectile extends Entity {
    constructor(x, y, vx, vy, type) {
        super(x, y, 15, 15);
        this.vx = vx;
        this.vy = vy;
        this.type = type;
        this.life = 100;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        if (this.type === 'water') this.vy += 0.2;
        this.life--;
        if (this.life <= 0) this.markedForDeletion = true;
    }
    draw(ctx, cx, cy) {
        const x = this.x - cx;
        const y = this.y - cy;
        if (this.type === 'fire') ctx.fillStyle = 'orange';
        else if (this.type === 'water') ctx.fillStyle = 'cyan';
        else if (this.type === 'heatwave') { ctx.fillStyle = 'red'; }
        else if (this.type === 'notify_bullet') { ctx.fillStyle = 'magenta'; }

        ctx.beginPath(); ctx.arc(x + 7, y + 7, 7, 0, Math.PI * 2); ctx.fill();
    }
}

// --- Main ---

function initGame(stageIdx) {
    currentStage = stageIdx;

    // Reset entities
    blocks = []; items = []; enemies = []; zones = []; projectiles = [];
    boss = null;

    // Parse Level
    const map = LEVELS[currentStage];
    for (let r = 0; r < map.length; r++) {
        for (let c = 0; c < map[r].length; c++) {
            const char = map[r][c];
            const x = c * TILE_SIZE;
            const y = r * TILE_SIZE;

            if (char === 'X') blocks.push(new Entity(x, y, TILE_SIZE, TILE_SIZE));
            if (char === 'P') player = new Player(x, y);
            if (char === 'F') items.push({ x, y, type: 'fire', active: true });
            if (char === 'B') items.push({ x, y, type: 'blue', active: true });
            if (char === 'C') items.push({ x, y, type: 'coin', active: true });
            if (char === '*') items.push({ x, y, type: 'star', active: true });
            if (char === '1' || char === '2' || char === '3') enemies.push(new Enemy(x, y, char));
            if (char === 'K') { boss = new Boss(x, y); enemies.push(boss); }
            if (char === 'S') zones.push({ x, y, type: 'sauna' });
            if (char === 'W') zones.push({ x, y, type: 'water' });
            if (char === 'R') zones.push({ x, y, type: 'rest' });
            if (char === 'G') zones.push({ x, y, type: 'goal' }); // Single Goal Tile for now (or multiple)
        }
    }

    // If no player found (e.g. title), make dummy
    if (!player) player = new Player(100, 100);

    camera = { x: 0, y: 0 };
    gameState = 'playing';
}

function update() {
    if (gameState !== 'playing') return;

    player.update();

    // Camera
    camera.x = player.x - SCREEN_WIDTH / 2;
    camera.x = Math.max(0, camera.x);
    camera.x = Math.min(camera.x, LEVELS[currentStage][0].length * TILE_SIZE - SCREEN_WIDTH);

    // Entities
    enemies.forEach(e => e.update());
    enemies = enemies.filter(e => !e.markedForDeletion); // actually need explicit hp check for normal enemies
    projectiles.forEach(p => p.update());
    projectiles = projectiles.filter(p => !p.markedForDeletion);

    // Collisions
    // Player vs Items
    items.forEach(i => {
        if (i.active && player.checkCollision({ ...i, width: 30, height: 30 })) {
            i.active = false;
            // Heal on item pickup
            player.hp = Math.min(player.hp + 1, 3);

            if (i.type === 'coin') { score += 100; coins++; }
            else if (i.type === 'fire') { player.transform('red'); }
            else if (i.type === 'blue') { player.transform('blue'); }
            else if (i.type === 'star') { player.transform('star'); }
        }
    });

    // Player vs Enemies
    enemies.forEach(e => {
        if (player.checkCollision(e)) {
            // Star Kill
            if (player.starTimer > 0) {
                e.markedForDeletion = true; // Instant kill
                score += 500;
                return;
            }
            // Jump Kill
            if (player.vy > 0 && player.y + player.height < e.y + e.height / 2) {
                player.vy = -8;
                player.vy = -8;
                if (e instanceof Boss) e.hp--; else e.markedForDeletion = true;
                if (e.hp <= 0) {
                    e.markedForDeletion = true;
                    if (e instanceof Boss) {
                        zones.push({ x: e.x, y: e.y + 20, type: 'goal', isNoren: true });
                        playSound('coin');
                    }
                }
            } else {
                player.takeDamage(1);
            }
        }
    });

    // Projectiles
    projectiles.forEach(p => {
        // vs Enemies
        if (p.type === 'fire' || p.type === 'water') {
            enemies.forEach(e => {
                if (p.checkCollision(e)) {
                    p.markedForDeletion = true;
                    if (e instanceof Boss) e.hp--; else e.markedForDeletion = true;
                    if (e.hp <= 0) {
                        e.markedForDeletion = true;
                        // Spawn Goal (Noren) on Boss Death
                        if (e instanceof Boss) {
                            zones.push({ x: e.x, y: e.y + 20, type: 'goal', isNoren: true });
                            playSound('coin'); // Sound effect
                        }
                    }
                }
            });
        }
        // vs Player
        if (p.type === 'heatwave' || p.type === 'notify_bullet') {
            if (p.checkCollision(player)) {
                player.takeDamage(1);
                p.markedForDeletion = true;
            }
        }
    });

    // Clean dead enemies
    enemies = enemies.filter(e => !e.markedForDeletion);

    // Goal
    zones.forEach(z => {
        if (z.type === 'goal' && player.checkCollision({ ...z, width: 40, height: 40 })) {
            // Next Stage
            score += 1000;
            if (currentStage < LEVELS.length - 1) {
                currentStage++;
                if (currentStage > maxUnlockedStage) maxUnlockedStage = currentStage;
                saveGame();
                initGame(currentStage);
            } else {
                gameState = 'win';
                document.getElementById('message-title').textContent = 'CONGRATULATIONS!';
                document.getElementById('message-subtitle').textContent = 'おめでとう！これで黒豚は無事に整った！';
                document.getElementById('message-overlay').classList.remove('hidden');

                // Ending BGM
                if (window.audioCtx) {
                    bgmPlaying = false; // Stop loop
                    // Play Fanfare
                    playEndingBGM();
                }
            }
        }
    });

    if (player.hp <= 0) {
        gameState = 'gameover';
        document.getElementById('message-title').textContent = 'GAME OVER';
        document.getElementById('message-subtitle').textContent = '';
        document.getElementById('message-overlay').classList.remove('hidden');
    }

    updateUI();
}

// Celebration BGM
function playEndingBGM() {
    const melody = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50]; // C E G C G C (Fanfare-ish)
    let idx = 0;
    const play = () => {
        if (gameState !== 'win') return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(melody[idx % melody.length], audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.3);
        idx++;
        setTimeout(play, 400);
    }
    play();
}

function updateUI() {
    document.getElementById('score-display').textContent = score.toString().padStart(6, '0');
    document.getElementById('totonoi-display').textContent = 'x ' + coins.toString().padStart(2, '0');

    // Stage Name Display
    const names = ["ENTRANCE", "COMMUTE", "RELATIONSHIP", "CORPORATE", "ULTIMATE SAUNA"];
    const currentName = names[currentStage] || "ZONE";
    document.getElementById('world-display').textContent = `${currentStage + 1}-1 ${currentName}`;

    // HP simple
    let hearts = '';
    for (let i = 0; i < 3; i++) hearts += (i < player.hp ? '❤️' : '🖤');
    // We need to inject this into DOM or use existing
    // Assuming hp-bar existence from previous step, let's just use document title or simple debug if UI missing
    // or reusing previous UI elements
    const hpEl = document.getElementById('hp-bar');
    if (hpEl) {
        // Clear children
        hpEl.innerHTML = '';
        for (let i = 0; i < 3; i++) {
            const div = document.createElement('div');
            div.className = 'hp-segment ' + (i < player.hp ? 'filled' : '');
            div.style.backgroundColor = (i < player.hp ? 'red' : 'transparent');
            hpEl.appendChild(div);
        }
    }
}

function draw() {
    ctx.fillStyle = COLORS.SKY;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (gameState === 'title' || !player || !camera) return;

    // Draw Level
    blocks.forEach(b => {
        if (b.x > camera.x - 100 && b.x < camera.x + SCREEN_WIDTH + 100) {
            ctx.fillStyle = COLORS.GROUND;
            ctx.fillRect(b.x - camera.x, b.y, b.width, b.height);
            ctx.strokeStyle = 'black';
            ctx.strokeRect(b.x - camera.x, b.y, b.width, b.height);
        }
    });

    zones.forEach(z => {
        if (z.x > camera.x - 100 && z.x < camera.x + SCREEN_WIDTH + 100) {
            if (z.type === 'goal') {
                if (z.isNoren) {
                    // Draw Noren (Bathhouse Curtain)
                    ctx.fillStyle = '#0033cc'; // Navy Blue
                    ctx.fillRect(z.x - camera.x, z.y - 40, 60, 40);
                    ctx.fillStyle = 'white';
                    ctx.font = '20px Arial';
                    ctx.fillText('ゆ', z.x - camera.x + 20, z.y - 15);
                    // Slits
                    ctx.strokeStyle = '#fff';
                    ctx.beginPath();
                    ctx.moveTo(z.x - camera.x + 20, z.y); ctx.lineTo(z.x - camera.x + 20, z.y - 20);
                    ctx.moveTo(z.x - camera.x + 40, z.y); ctx.lineTo(z.x - camera.x + 40, z.y - 20);
                    ctx.stroke();
                } else {
                    ctx.fillStyle = 'gold';
                    ctx.fillRect(z.x - camera.x, z.y, 40, 80);
                    ctx.fillStyle = 'white'; ctx.fillText('GOAL', z.x - camera.x, z.y + 40);
                }
            } else {
                ctx.fillStyle = (z.type === 'sauna' ? 'red' : (z.type === 'water' ? 'blue' : 'green'));
                ctx.globalAlpha = 0.5;
                ctx.fillRect(z.x - camera.x, z.y, 40, 40);
                ctx.globalAlpha = 1.0;
            }
        }
    });

    items.forEach(i => {
        if (!i.active) return;
        const x = i.x - camera.x;
        if (i.type === 'fire') {
            ctx.fillStyle = COLORS.RED_PIG;
            ctx.fillRect(x + 10, i.y + 10, 20, 20); // Square
            ctx.strokeStyle = '#fff'; ctx.strokeRect(x + 10, i.y + 10, 20, 20);
        } else {
            ctx.fillStyle = (i.type === 'blue' ? 'blue' : (i.type === 'star' ? 'white' : 'gold'));
            ctx.beginPath(); ctx.arc(x + 20, i.y + 20, 15, 0, Math.PI * 2); ctx.fill();
        }
    });

    enemies.forEach(e => {
        e.draw(ctx, camera.x, 0);
        // Boss HP Bar
        if (e instanceof Boss) {
            const barWidth = 100;
            const x = e.x - camera.x + e.width / 2 - barWidth / 2;
            const y = e.y - 20;
            ctx.fillStyle = 'black'; ctx.fillRect(x, y, barWidth, 10);
            ctx.fillStyle = 'red'; ctx.fillRect(x, y, barWidth * (e.hp / e.maxHp), 10);
            ctx.strokeStyle = 'white'; ctx.strokeRect(x, y, barWidth, 10);
        }
    });
    projectiles.forEach(p => p.draw(ctx, camera.x, 0));
    player.draw(ctx, camera.x, 0);

    // Ending Icon Overlay (Onsen Mark)
    if (gameState === 'win') {
        const cx = SCREEN_WIDTH / 2;
        const cy = SCREEN_HEIGHT / 2 - 50;

        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

        // Draw Onsen Mark ♨️
        ctx.fillStyle = 'red';
        ctx.beginPath(); ctx.arc(cx, cy, 60, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'white'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, 60, 0, Math.PI * 2); ctx.stroke();

        ctx.fillStyle = 'white';
        ctx.font = '40px Arial';
        ctx.fillText('♨️', cx - 20, cy + 15);
    }
}

function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
}

// Global start
loadGame();

document.getElementById('restart-btn').addEventListener('click', () => {
    document.getElementById('message-overlay').classList.add('hidden');
    score = 0; coins = 0; // Reset Score
    initGame(currentStage); // Retry current stage
    startBGM();
});

// Global Input Listener
document.addEventListener('keydown', e => {
    keys[e.code] = true;

    // Start Game from Title
    if (e.code === 'Space' && gameState === 'title') {
        document.getElementById('start-screen').classList.add('hidden');
        score = 0; coins = 0; // Reset Score
        initGame(selectedTitleStage);
        startBGM();
    }

    // Stage Select in Title
    if (gameState === 'title') {
        if (e.code === 'ArrowRight') {
            selectedTitleStage = Math.min(selectedTitleStage + 1, maxUnlockedStage);
            updateTitleUI();
        }
        if (e.code === 'ArrowLeft') {
            selectedTitleStage = Math.max(selectedTitleStage - 1, 0);
            updateTitleUI();
        }
    }
});
document.addEventListener('keyup', e => keys[e.code] = false);

// Helper to update HTML Title UI
let selectedTitleStage = 0;
function updateTitleUI() {
    const el = document.getElementById('stage-select-display');
    if (el) el.textContent = `STAGE ${selectedTitleStage + 1}`;
}

// Global start
loadGame();
selectedTitleStage = maxUnlockedStage; // Default to max
// Add UI element injection if missing, or user can add to HTML
// For now let's rely on updating HTML content dynamically if it exists, or just use notify to ask user to add it?
// Better: Inject it via JS if not present
if (!document.getElementById('stage-select-display')) {
    const menu = document.querySelector('.menu-area');
    if (menu) {
        const div = document.createElement('div');
        div.style.marginTop = '20px';
        div.style.color = '#fff';
        div.style.fontFamily = '"Press Start 2P"';
        div.innerHTML = 'SELECT STAGE<br><br><span id="stage-select-display">STAGE 1</span><br><span style="font-size:10px">◀ OR ▶</span>';
        menu.appendChild(div);
    }
    updateTitleUI();
}
loop();

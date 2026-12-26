/**
 * SKILLS UNIVERSE ENGINE
 * A custom physics-based force-directed graph renderer on HTML5 Canvas.
 * No external libraries. Pure performance.
 */

import { isPageHidden } from './dom-helpers.js';

export const SkillsUniverse = {
    canvas: null,
    ctx: null,
    nodes: [],
    springs: [],
    animationFrame: null,
    width: 0,
    height: 0,
    draggedNode: null,
    hoveredNode: null,
    mouse: { x: 0, y: 0 },
    isRunning: false,

    // Configuration
    config: {
        friction: 0.90,
        springStiffness: 0.04,
        springLength: 128,
        repulsion: 2900,
        nodeRadius: 13,
        colors: {
            frontend: '#00f0ff', // Cyan
            backend: '#aa00ff',  // Purple
            db: '#ff00aa',       // Pink
            tool: '#00ff88',     // Green
            core: '#ffffff'      // White centre
        }
    },

    // Raw Data
    skillData: [
        // CORE
        { id: 'core', label: 'FULL STACK', type: 'core', x: 0, y: 0, r: 46 },

        // FRONTEND
        { id: 'react', label: 'React', type: 'frontend' },
        { id: 'ts', label: 'TypeScript', type: 'frontend' },
        { id: 'three', label: 'Three.js', type: 'frontend' },
        { id: 'html', label: 'HTML5', type: 'frontend' },
        { id: 'css', label: 'CSS3', type: 'frontend' },
        { id: 'vite', label: 'Vite', type: 'frontend' },

        // BACKEND
        { id: 'node', label: 'Node.js', type: 'backend' },
        { id: 'python', label: 'Python', type: 'backend' },
        { id: 'api', label: 'REST API', type: 'backend' },
        { id: 'auth', label: 'Auth', type: 'backend' },

        // DATABASE
        { id: 'postgres', label: 'PostgreSQL', type: 'db' },
        { id: 'mongo', label: 'MongoDB', type: 'db' },
        { id: 'redis', label: 'Redis', type: 'db' },

        // AI / AGENTS
        { id: 'claude', label: 'Claude Code', type: 'backend' },
        { id: 'mcp', label: 'MCP Protocol', type: 'backend' },

        // TOOLS
        { id: 'git', label: 'Git', type: 'tool' },
        { id: 'docker', label: 'Docker', type: 'tool' },
        { id: 'aws', label: 'AWS', type: 'tool' },
        { id: 'linux', label: 'Linux', type: 'tool' },
        { id: 'playwright', label: 'Playwright', type: 'tool' }
    ],

    connections: [
        // Connect Core to Main Categories
        ['core', 'react'], ['core', 'node'], ['core', 'postgres'], ['core', 'git'],

        // Frontend Cluster
        ['react', 'ts'], ['react', 'three'], ['react', 'vite'],
        ['html', 'css'], ['css', 'three'],

        // Backend Cluster
        ['node', 'api'], ['node', 'auth'], ['node', 'mongo'],
        ['python', 'api'],

        // Database Cluster
        ['postgres', 'node'], ['redis', 'node'],

        // AI / Agents Cluster
        ['claude', 'node'], ['claude', 'python'], ['claude', 'mcp'],
        ['mcp', 'api'],

        // Tools Integration
        ['git', 'linux'], ['docker', 'aws'], ['docker', 'node'],
        ['aws', 'node'], ['playwright', 'node'], ['playwright', 'docker']
    ],

    /**
     * initialize the universe inside a DOM container
     */
    init(container) {
        // Cleanup old instance if needed
        if (this.canvas) this.stop();

        this.canvas = document.createElement('canvas');
        this.canvas.className = 'skills-canvas';
        this.ctx = this.canvas.getContext('2d');
        container.appendChild(this.canvas);

        // Set dimensions
        this.resize(container.clientWidth, container.clientHeight);

        // Initialize Physics World
        this.buildGraph();

        // Event Listeners — store bound refs so stop() can remove them all
        this._onMouseDown = (e) => this.inputStart(e);
        this._onMouseMove = (e) => this.inputMove(e);
        this._onMouseUp = () => this.inputEnd();
        this._onResize = () => {
            if (this.canvas && this.canvas.parentElement) {
                this.resize(this.canvas.parentElement.clientWidth, this.canvas.parentElement.clientHeight);
            }
        };
        this.canvas.addEventListener('mousedown', this._onMouseDown);
        this.canvas.addEventListener('mousemove', this._onMouseMove);
        window.addEventListener('mouseup', this._onMouseUp);
        window.addEventListener('resize', this._onResize);

        // Start Loop
        this.isRunning = true;
        this.loop();

        this.settle();
    },

    // Spread out before the first frame a visitor sees, so no two names start on top of each other.
    // A start that ends with two names touching is thrown again.
    settle() {
        for (let tries = 0; tries < 12; tries++) {
            this.burst();
            for (let i = 0; i < 260; i++) this.update();
            if (!this.crowded()) return;
        }
    },

    crowded() {
        const touch = (a, b) => {
            if (b.id === 'core') [a, b] = [b, a];
            const dx = Math.abs(a.x - b.x), dy = b.y - a.y;
            if (a.id === 'core') return dx < 78 && dy > -a.radius - 32 && dy < a.radius + 12;
            return dx < 76 && Math.abs(dy) < 36;
        };
        return this.nodes.some((a, i) => this.nodes.slice(i + 1).some((b) => touch(a, b)));
    },

    stop() {
        this.isRunning = false;
        if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
        if (this.canvas) {
            this.canvas.removeEventListener('mousedown', this._onMouseDown);
            this.canvas.removeEventListener('mousemove', this._onMouseMove);
        }
        if (this._onMouseUp) window.removeEventListener('mouseup', this._onMouseUp);
        if (this._onResize) window.removeEventListener('resize', this._onResize);
        if (this.canvas) this.canvas.remove();
        this._onMouseDown = null;
        this._onMouseMove = null;
        this._onMouseUp = null;
        this._onResize = null;
    },

    resize(w, h) {
        this.width = w;
        this.height = h;
        // Handle high DPI
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.canvas.width = w * dpr;
        this.canvas.height = h * dpr;
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        this.ctx.scale(dpr, dpr);
    },

    // A phone with its browser bars showing: everything is a size smaller so all the names still have room.
    isTight() { return this.width < 500 && this.height < 600; },

    buildGraph() {
        const tight = this.isTight();
        // Create Nodes
        this.nodes = this.skillData.map(d => ({
            ...d,
            x: this.width / 2 + (Math.random() - 0.5) * 50,
            y: this.height / 2 + (Math.random() - 0.5) * 50,
            vx: 0,
            vy: 0,
            mass: d.type === 'core' ? 5 : 1,
            radius: d.r ? (tight ? 40 : d.r) : tight ? 10 : this.config.nodeRadius,
            color: this.config.colors[d.type]
        }));

        // Create Springs
        this.springs = [];
        this.connections.forEach(([idA, idB]) => {
            const nodeA = this.nodes.find(n => n.id === idA);
            const nodeB = this.nodes.find(n => n.id === idB);
            if (nodeA && nodeB) {
                this.springs.push({ a: nodeA, b: nodeB });
            }
        });
    },

    burst() {
        // Initial explosion to spread nodes
        this.nodes.forEach(node => {
            if (node.id === 'core') return;
            const angle = Math.random() * Math.PI * 2;
            const force = 15;
            node.vx = Math.cos(angle) * force;
            node.vy = Math.sin(angle) * force;
        });
    },

    loop() {
        if (!this.isRunning) return;
        if (isPageHidden()) { this.animationFrame = requestAnimationFrame(() => this.loop()); return; }  // skip frame when hidden

        // Auto-stop if canvas is removed from DOM
        if (this.canvas && !this.canvas.isConnected) {
            this.stop();
            return;
        }

        this.update();
        this.draw();
        this.animationFrame = requestAnimationFrame(() => this.loop());
    },

    update() {
        // Physics Steps
        const nodes = this.nodes;
        const cfg = this.config;
        const narrow = this.width < 500;

        // 1. Repulsion (Nodes push apart)
        for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {
                const a = nodes[i];
                const b = nodes[j];
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                let dist = Math.hypot(dx, dy);
                if (dist === 0) dist = 0.1; // Prevent div by zero

                const force = cfg.repulsion / (dist * dist);
                const fx = (dx / dist) * force;
                const fy = (dy / dist) * force;

                if (a.id !== 'core' && a !== this.draggedNode) {
                    a.vx -= fx;
                    a.vy -= fy;
                }
                if (b.id !== 'core' && b !== this.draggedNode) {
                    b.vx += fx;
                    b.vy += fy;
                }
            }
        }

        // 2. Springs (Connections pull together)
        this.springs.forEach(spring => {
            const a = spring.a;
            const b = spring.b;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            let dist = Math.hypot(dx, dy);
            if (dist === 0) dist = 0.1; // Prevent NaN from division by zero

            // A phone is too narrow for long springs, so the names decide where things stand there.
            const stretch = dist - (narrow ? 88 : cfg.springLength);
            const force = stretch * (narrow ? 0.012 : cfg.springStiffness);
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;

            if (a.id !== 'core' && a !== this.draggedNode) {
                a.vx += fx;
                a.vy += fy;
            }
            if (b.id !== 'core' && b !== this.draggedNode) {
                b.vx -= fx;
                b.vy -= fy;
            }
        });

        // 3. Center Gravity (Keep in view)
        const cx = this.width / 2;
        const cy = this.height / 2;
        nodes.forEach(node => {
            if (node.id === 'core') {
                // Core stays center with slight drift
                node.x += (cx - node.x) * 0.05;
                node.y += (cy - node.y) * 0.05;
                return;
            }
            if (node === this.draggedNode) return;

            // Pull to center
            node.vx += (cx - node.x) * 0.0005;
            node.vy += (cy - node.y) * 0.0005;

            // Apply Velocity & Friction
            node.x += node.vx;
            node.y += node.vy;
            node.vx *= cfg.friction;
            node.vy *= cfg.friction;

        });

        // 4. Every name keeps its own patch of space (a label is about 90 wide, a dot and its label about 46 tall).
        // Several passes, because pushing two names apart can push one of them onto a third.
        for (let pass = 0; pass < 6; pass++) {
            this.separate(nodes);
            nodes.forEach(node => {
                if (node.id === 'core' || node === this.draggedNode) return;
                // A name is wider than its dot, so the walls leave room for it.
                node.x = Math.max(56, Math.min(this.width - 56, node.x));
                node.y = Math.max(26, Math.min(this.height - 40, node.y));
            });
        }
    },

    separate(nodes) {
        const tight = this.isTight();
        for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {
                const a = nodes[i], b = nodes[j];
                const core = a.id === 'core' || b.id === 'core';
                const dx = b.x - a.x, dy = b.y - a.y;
                // A name hangs under its dot, so one that stands over the core needs the height of its name too.
                const over = core && (a.id === 'core' ? dy < 0 : dy > 0);
                const wide = core ? (tight ? 92 : 100) : 94, tall = core ? (tight ? (over ? 78 : 58) : over ? 88 : 68) : tight ? 42 : 48;
                const overX = wide - Math.abs(dx), overY = tall - Math.abs(dy);
                if (overX <= 0 || overY <= 0) continue;
                const still = (n) => n.id === 'core' || n === this.draggedNode;
                const share = still(a) || still(b) ? 0.6 : 0.3;
                const [px, py] = overX / wide < overY / tall ? [Math.sign(dx || 1) * overX * share, 0] : [0, Math.sign(dy || 1) * overY * share];
                if (!still(a)) { a.x -= px; a.y -= py; }
                if (!still(b)) { b.x += px; b.y += py; }
            }
        }
    },

    draw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);

        // Draw Connections
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        this.springs.forEach(spring => {
            ctx.moveTo(spring.a.x, spring.a.y);
            ctx.lineTo(spring.b.x, spring.b.y);
        });
        ctx.stroke();

        // Draw Nodes
        this.nodes.forEach(node => {
            const isHover = (node === this.hoveredNode || node === this.draggedNode);

            // Node Circle
            ctx.beginPath();
            ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(10, 10, 15, 0.95)'; // Dark centre, tinted
            ctx.fill();
            ctx.globalAlpha = 0.35;
            ctx.fillStyle = node.color;
            ctx.fill();
            ctx.globalAlpha = 1;

            ctx.lineWidth = isHover ? 3 : 2;
            ctx.strokeStyle = node.color;
            ctx.stroke();

            // The name: inside the centre, under every other dot.
            const inside = node.id === 'core';
            ctx.font = `${isHover ? 700 : 600} 13px Tomorrow, system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const y = inside ? node.y : node.y + node.radius + 13;
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(4, 4, 12, 0.9)';
            ctx.strokeText(node.label, node.x, y);
            ctx.fillStyle = isHover ? '#ffffff' : '#dfe6fb';
            ctx.fillText(node.label, node.x, y);
        });
    },

    // --- Inputs ---

    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: (e.clientX - rect.left),
            y: (e.clientY - rect.top)
        };
    },

    inputStart(e) {
        const pos = this.getMousePos(e);
        // Find clicked node
        for (let i = this.nodes.length - 1; i >= 0; i--) {
            const n = this.nodes[i];
            const dx = pos.x - n.x;
            const dy = pos.y - n.y;
            if (dx * dx + dy * dy < Math.max(22, n.radius) ** 2) {
                this.draggedNode = n;
                // n.vx = 0; n.vy = 0;
                return;
            }
        }
    },

    inputMove(e) {
        const pos = this.getMousePos(e);
        this.mouse = pos;

        // Handle Drag
        if (this.draggedNode) {
            this.draggedNode.x = pos.x;
            this.draggedNode.y = pos.y;
            this.draggedNode.vx = 0;
            this.draggedNode.vy = 0;
        }

        // Handle Hover
        this.hoveredNode = null;
        for (let i = this.nodes.length - 1; i >= 0; i--) {
            const n = this.nodes[i];
            const dx = pos.x - n.x;
            const dy = pos.y - n.y;
            if (dx * dx + dy * dy < Math.max(22, n.radius) ** 2) {
                this.hoveredNode = n;
                this.canvas.style.cursor = 'pointer';
                return;
            }
        }
        this.canvas.style.cursor = 'default';
    },

    inputEnd() {
        this.draggedNode = null;
    }
};

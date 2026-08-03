import {
    FilesetResolver,
    HandLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18";

const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const star = new Image();
star.src = "assets/star.png";
const flower = new Image();
flower.src = "assets/flower.png";

let flowerAngle = 0;
let smoothX = window.innerWidth / 2;
let smoothY = window.innerHeight / 2;
let smoothSize = 120;
let particles = [];

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

async function setupHandLandmarker() {

    const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm"
    );

    return await HandLandmarker.createFromOptions(
        vision,
        {
            baseOptions: {
                modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
            },

            runningMode: "VIDEO",

            numHands: 2
        }
    );
}

const handLandmarker = await setupHandLandmarker();

const connections = [

    // Thumb
    [0,1],[1,2],[2,3],[3,4],

    // Index
    [0,5],[5,6],[6,7],[7,8],

    // Middle
    [9,10],[10,11],[11,12],[5,9],

    // Ring
    [13,14],[14,15],[15,16],[9,13],

    // Pinky
    [17,18],[18,19],[19,20],[13,17],

    // Palm
    [0,17]

];

function drawStar(x, y, size = 24){

    if(!star.complete) return;

    ctx.save();

    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 25;

    ctx.drawImage(
        star,
        x - size / 2,
        y - size / 2,
        size,
        size
   );

   ctx.restore();

}

function drawFlower(x, y, size, angle){

    if(!flower.complete) return;

    ctx.save();

    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.shadowColor = "#d66cff";
    ctx.shadowBlur = 40;

    ctx.drawImage(
        flower,
        -size / 2,
        -size / 2,
        size,
        size
    );

    ctx.restore();

}

function spawnParticle(x, y){

    particles.push({

        x: x,
        y: y,

        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 2,

        life: 1,
        size: Math.random() * 4 + 2

    });

}

function updateParticles(){

    for(let i = particles.length - 1; i >= 0; i--){

        const p = particles[i];

        p.x += p.vx;
        p.y += p.vy;

        p.life -= 0.02;

        if(p.life <= 0){

            particles.splice(i,1);
            continue;

        }

        ctx.save();

        ctx.globalAlpha = p.life;

        ctx.fillStyle = "#ffd6ff";

        ctx.shadowColor = "#ff66ff";
        ctx.shadowBlur = 20;

        ctx.beginPath();
        ctx.arc(
            p.x,
            p.y,
            p.size,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.restore();

    }

}

function lerp(start, end, amount){
    return start + (end - start) * amount;
}

async function startCamera(){

    const stream = await navigator.mediaDevices.getUserMedia({
    video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30 }
    }
});

    video.srcObject = stream;

    video.onloadedmetadata=()=>{

        video.play();

        requestAnimationFrame(draw);

    };

}

async function draw(){

    ctx.drawImage(
        video,
        0,
        0,
        canvas.width,
        canvas.height
    );

    const results = handLandmarker.detectForVideo(
        video,
        performance.now()
    );

    if(results.landmarks){

        for(const hand of results.landmarks){

            ctx.strokeStyle = "#ff66ff";
            ctx.lineWidth = 3;

            ctx.shadowColor = "#ff66ff";
            ctx.shadowBlur = 15;

            // Draw hand skeleton
            for(const [a, b] of connections){

                const p1 = hand[a];
                const p2 = hand[b];

                ctx.beginPath();

                ctx.moveTo(
                    p1.x * canvas.width,
                    p1.y * canvas.height
                );

                ctx.lineTo(
                    p2.x * canvas.width,
                    p2.y * canvas.height
                );

                ctx.stroke();
            }

            // Draw stars on fingertips
            const fingertips = [4, 8, 12, 16, 20];

            for(const i of fingertips){

                const point = hand[i];

                const x = point.x * canvas.width;
                const y = point.y * canvas.height;

                drawStar(x, y, 35);

                if(Math.random() < 0.08){
                    spawnParticle(x, y);
                }
            }
        }

        // Draw flower only when TWO hands are visible
        if(results.landmarks.length === 2){

            const hand1 = results.landmarks[0];
            const hand2 = results.landmarks[1];

            const p1 = hand1[9];
            const p2 = hand2[9];

            const x1 = p1.x * canvas.width;
            const y1 = p1.y * canvas.height;

            const x2 = p2.x * canvas.width;
            const y2 = p2.y * canvas.height;

            const centerX = (x1 + x2) / 2;
            const centerY = (y1 + y2) / 2;

            const distance = Math.hypot(
                x2 - x1,
                y2 - y1
            );

            const targetSize = Math.max(
                120,
                distance * 0.5
            );

            smoothX = lerp(
                smoothX,
                centerX,
                0.15
            );

            smoothY = lerp(
                smoothY,
                centerY,
                0.15
            );

            smoothSize = lerp(
                smoothSize,
                targetSize,
                0.15
            );

            flowerAngle += 0.01;

            const floatY =
                Math.sin(performance.now() * 0.003) * 8;

            const pulse =
                Math.sin(performance.now() * 0.004) * 8;

            drawFlower(
                smoothX,
                smoothY + floatY,
                smoothSize + pulse,
                flowerAngle
            );
        }
    }

    updateParticles();

    requestAnimationFrame(draw);
}
startCamera();
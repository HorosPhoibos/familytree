let alreadyDrawn = new Set();
let globalData = []; 

// --- AUDIO CONTROLS ---
const music = document.getElementById('bgm');
const musicBtn = document.getElementById('music-toggle');
if (music) music.volume = 0.5;

if (musicBtn && music) {
    musicBtn.addEventListener('click', () => {
        if (music.paused) {
            music.play();
            musicBtn.innerText = '🔊';
        } else {
            music.pause();
            musicBtn.innerText = '🔇';
        }
    });

    document.body.addEventListener('click', () => {
        if (music.paused && musicBtn.innerText === '🔇') {
            music.play();
            musicBtn.innerText = '🔊';
        }
    }, { once: true });
}

// --- MAIN BUILD FUNCTION ---
async function buildFamilyTree() {
    try {
        const response = await fetch('data.json');
        globalData = await response.json();
        const treeContainer = document.getElementById('tree-container');
        
        alreadyDrawn.clear(); 
        const treeHTML = `<div class="tree">${createTreeLevel(globalData, null)}</div>`;
        
        treeContainer.innerHTML = `<svg id="constellation-overlay"></svg>` + treeHTML;

        setupSearch();
        setupBirthdayCountdown(globalData);
        
        setTimeout(() => {
            drawConstellationLines(globalData);
        }, 100);

    } catch (error) {
        console.error("Error loading the JSON data:", error);
    }
}

window.addEventListener('resize', () => {
    if(globalData.length > 0) drawConstellationLines(globalData);
});

function createTreeLevel(data, parentId) {
    const children = data.filter(person => person.parentId === parentId);
    if (children.length === 0) return '';

    // NEW: We add an invisible ID to the branch so the script can find the children later!
    let html = `<ul data-parent="${parentId}">`;

    children.forEach(person => {
        if (alreadyDrawn.has(person.id)) return;

        html += '<li>';
        html += '<div class="couple-container">';
        
        html += renderCharacterCard(person);
        alreadyDrawn.add(person.id);

        if (person.spouseId) {
            const spouse = data.find(p => p.id === person.spouseId);
            if (spouse && !alreadyDrawn.has(spouse.id) && spouse.parentId === null) {
                html += renderCharacterCard(spouse);
                alreadyDrawn.add(spouse.id);
            }
        }

        html += '</div>';
        html += createTreeLevel(data, person.id);
        html += '</li>';
    });

    html += '</ul>';
    return html;
}

function renderCharacterCard(person) {
    const zodiac = getZodiac(person.tanggalLahir);
    const element = getRandomElement();
    const isHonored = person.status === "Honored";
    
    const displayLevel = isHonored ? "MAX" : calculateLevel(person.tanggalLahir);
    const rarity = isHonored ? '★★★★★' : (Math.random() > 0.5 ? '★★★★★' : '★★★★');
    const statusClass = isHonored ? "status-honored" : "";

    return `
        <div class="character-card ${statusClass}" data-id="${person.id}" onclick="openModal(this)">
            <div class="foto-container">
                <img src="${person.foto}" onerror="this.src='https://via.placeholder.com/250x250?text=No+Photo'">
            </div>
            <div class="stars">${rarity}</div>
            <h2 class="name">${person.name}</h2>
            <p class="info">Lv. ${displayLevel}</p>
            <p class="info">${zodiac}</p>
            <span class="element ${element.toLowerCase()}">${element}</span>
        </div>
    `;
}

// --- MAGIC CONSTELLATION LINE FUNCTION ---
function drawConstellationLines(data) {
    const svg = document.getElementById('constellation-overlay');
    const container = document.getElementById('tree-container');
    if(!svg || !container) return;
    
    svg.innerHTML = ''; 
    svg.style.width = container.scrollWidth + 'px';
    svg.style.height = container.scrollHeight + 'px';
    
    data.forEach(person => {
        if (person.spouseId && person.id < person.spouseId) { 
            const card1 = document.querySelector(`[data-id="${person.id}"]`);
            const card2 = document.querySelector(`[data-id="${person.spouseId}"]`);
            
            if (card1 && card2 && card1.parentElement !== card2.parentElement) {
                const rect1 = card1.getBoundingClientRect();
                const rect2 = card2.getBoundingClientRect();
                const containerRect = container.getBoundingClientRect();
                
                const x1 = rect1.left + (rect1.width / 2) - containerRect.left + container.scrollLeft;
                const y1 = rect1.top + (rect1.height / 2) - containerRect.top + container.scrollTop;
                const x2 = rect2.left + (rect2.width / 2) - containerRect.left + container.scrollLeft;
                const y2 = rect2.top + (rect2.height / 2) - containerRect.top + container.scrollTop;
                
                // Draw the glowing dashed line
                const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                line.setAttribute('x1', x1);
                line.setAttribute('y1', y1);
                line.setAttribute('x2', x2);
                line.setAttribute('y2', y2);
                line.setAttribute('stroke', '#cca45c'); 
                line.setAttribute('stroke-width', '4');
                line.setAttribute('stroke-dasharray', '10, 10'); 
                line.style.filter = "drop-shadow(0px 0px 8px #cca45c)"; 
                svg.appendChild(line);

                // NEW: Find the children and slide them to the absolute middle!
                let childUl = document.querySelector(`ul[data-parent="${person.id}"]`);
                if (!childUl) childUl = document.querySelector(`ul[data-parent="${person.spouseId}"]`);

                if (childUl) {
                    // Calculate half the distance between Mama and Bapak
                    const shiftX = (x2 - x1) / 2;
                    // Slide the children's branch over
                    childUl.style.transform = `translateX(${shiftX}px)`;
                }
            }
        }
    });
}

// --- UTILITIES ---
function calculateLevel(dateString) {
    const birthDate = new Date(dateString);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDifference = today.getMonth() - birthDate.getMonth();
    
    if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
}

function setupBirthdayCountdown(data) {
    const today = new Date();
    let nextBirthdayDate = null;
    let targetPerson = null;
    let minDiff = Infinity;

    data.forEach(person => {
        const bday = new Date(person.tanggalLahir);
        let nextBdayThisYear = new Date(today.getFullYear(), bday.getMonth(), bday.getDate());

        if (today.getTime() > nextBdayThisYear.getTime() + 86400000) {
            nextBdayThisYear.setFullYear(today.getFullYear() + 1);
        }

        const diff = nextBdayThisYear.getTime() - today.getTime();
        if (diff < minDiff) {
            minDiff = diff;
            nextBirthdayDate = nextBdayThisYear;
            targetPerson = person;
        }
    });

    if (targetPerson) {
        document.getElementById('birthday-name').innerText = targetPerson.name;
        
        setInterval(() => {
            const now = new Date().getTime();
            const distance = nextBirthdayDate.getTime() - now;

            const days = Math.floor(distance / (1000 * 60 * 60 * 24));
            const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((distance % (1000 * 60)) / 1000);

            document.getElementById('countdown-timer').innerText = 
                `${days}d ${hours}h ${minutes}m ${seconds}s`;
        }, 1000);
    }
}

function getZodiac(dateString) {
    const date = new Date(dateString);
    const month = date.getMonth() + 1;
    const day = date.getDate();

    if ((month == 1 && day <= 19) || (month == 12 && day >= 22)) return "Capricorn";
    if ((month == 1 && day >= 20) || (month == 2 && day <= 18)) return "Aquarius";
    if ((month == 2 && day >= 19) || (month == 3 && day <= 20)) return "Pisces";
    if ((month == 3 && day >= 21) || (month == 4 && day <= 19)) return "Aries";
    if ((month == 4 && day >= 20) || (month == 5 && day <= 20)) return "Taurus";
    if ((month == 5 && day >= 21) || (month == 6 && day <= 20)) return "Gemini";
    if ((month == 6 && day >= 21) || (month == 7 && day <= 22)) return "Cancer";
    if ((month == 7 && day >= 23) || (month == 8 && day <= 22)) return "Leo";
    if ((month == 8 && day >= 23) || (month == 9 && day <= 22)) return "Virgo";
    if ((month == 9 && day >= 23) || (month == 10 && day <= 22)) return "Libra";
    if ((month == 10 && day >= 23) || (month == 11 && day <= 21)) return "Scorpio";
    if ((month == 11 && day >= 22) || (month == 12 && day <= 21)) return "Sagittarius";
    return "Unknown";
}

function getRandomElement() {
    const elements = ["Pyro", "Hydro", "Anemo", "Electro", "Dendro", "Cryo", "Geo"];
    return elements[Math.floor(Math.random() * elements.length)];
}

function setupSearch() {
    const searchBar = document.getElementById('search-bar');
    
    searchBar.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase();
        const cards = document.querySelectorAll('.character-card');
        
        cards.forEach(card => {
            const name = card.querySelector('.name').innerText.toLowerCase();
            if (searchTerm !== "" && name.includes(searchTerm)) {
                card.classList.add('highlight');
            } else {
                card.classList.remove('highlight');
            }
        });
    });
}

// --- ZOOM / MODAL LOGIC ---
function openModal(cardElement) {
    const modal = document.getElementById('character-modal');
    const modalBody = document.getElementById('modal-body');
    
    modalBody.innerHTML = ''; 
    
    const clonedCard = cardElement.cloneNode(true);
    clonedCard.onclick = null; 
    clonedCard.style.margin = "0"; 
    
    modalBody.appendChild(clonedCard);
    modal.style.display = 'flex';
}

function closeModal() {
    document.getElementById('character-modal').style.display = 'none';
}

window.onclick = function(event) {
    const modal = document.getElementById('character-modal');
    if (event.target === modal) {
        closeModal();
    }
}

buildFamilyTree();
/* --- JavaScript (Logique de Comparaison Avancée) --- */

// --- Variables Globales ---
let currentDiffIndex = -1; // Index de la différence actuellement sélectionnée
let diffElements = []; // Tableau stockant les éléments HTML des différences

// --- Initialisation et Écouteurs d'Événements ---
document.addEventListener('DOMContentLoaded', () => {
    // Attache les écouteurs aux boutons principaux
    document.getElementById('comparerBtn').addEventListener('click', handleCompareClick);
    document.getElementById('effacerBtn').addEventListener('click', effacerChamps);

    // Attache les écouteurs pour la navigation entre les différences
    document.getElementById('prevDiffBtn').addEventListener('click', () => navigateDiff(-1));
    document.getElementById('nextDiffBtn').addEventListener('click', () => navigateDiff(1));

    // Attache les écouteurs pour le défilement synchronisé
    const output1 = document.getElementById('output1');
    const output2 = document.getElementById('output2');
    
    // Utilisation d'un flag pour éviter la boucle infinie de défilement
    let isSyncingLeft = false;
    let isSyncingRight = false;

    output1.addEventListener('scroll', function() {
        if (!isSyncingLeft) {
            isSyncingRight = true;
            output2.scrollTop = this.scrollTop;
            output2.scrollLeft = this.scrollLeft;
        }
        isSyncingLeft = false;
    });

    output2.addEventListener('scroll', function() {
        if (!isSyncingRight) {
            isSyncingLeft = true;
            output1.scrollTop = this.scrollTop;
            output1.scrollLeft = this.scrollLeft;
        }
        isSyncingRight = false;
    });

    // Pré-remplissage pour test
    document.getElementById('texte1').value = "function hello() {\n  console.log('Hello world');\n}\n\nconst a = 10;";
    document.getElementById('texte2').value = "function hello() {\n  console.log('Hello universe');\n}\n\nlet a = 20;";
    
    // Lancer une première comparaison
    handleCompareClick();
});

/**
 * Gère le clic sur le bouton "Comparer".
 */
function handleCompareClick() {
    // Affiche le spinner de chargement
    document.getElementById('loadingSpinner').classList.remove('hidden');
    document.getElementById('resultsToolbar').classList.add('hidden');

    // Utilise setTimeout pour permettre au navigateur d'afficher le spinner avant de bloquer le thread
    setTimeout(() => {
        comparerTextes();
        // Cache le spinner une fois terminé
        document.getElementById('loadingSpinner').classList.add('hidden');
        document.getElementById('resultsToolbar').classList.remove('hidden');
    }, 50);
}

/**
 * Efface tous les champs et réinitialise l'état.
 */
function effacerChamps() {
    document.getElementById('texte1').value = '';
    document.getElementById('texte2').value = '';
    document.getElementById('output1').innerHTML = '';
    document.getElementById('output2').innerHTML = '';
    document.getElementById('statAdded').textContent = '0';
    document.getElementById('statRemoved').textContent = '0';
    document.getElementById('diffCounter').textContent = '0 / 0';
    document.getElementById('prevDiffBtn').disabled = true;
    document.getElementById('nextDiffBtn').disabled = true;
    document.getElementById('resultsToolbar').classList.add('hidden');
    // Remettre le select sur auto
    document.getElementById('languageSelect').value = 'auto';
    currentDiffIndex = -1;
    diffElements = [];
}

/**
 * Détecte le langage à partir du texte et met à jour le menu déroulant.
 */
function reDetectLanguage() {
    const select = document.getElementById('languageSelect');
    const texte1 = document.getElementById('texte1').value;
    const texte2 = document.getElementById('texte2').value;

    // On essaie de détecter sur le texte le plus long pour plus de précision
    const textToDetect = texte1.length > texte2.length ? texte1 : texte2;
    if (textToDetect.trim().length === 0) {
        select.value = 'auto'; // Si pas de texte, on remet sur auto
        return;
    }

    const detectionResult = hljs.highlightAuto(textToDetect);
    const detectedLang = detectionResult.language;

    // Si un langage est détecté, on essaie de mettre à jour le select
    if (detectedLang) {
        // Vérifie si l'option existe dans notre select avant de la changer
        let matchFound = false;
        for (let i = 0; i < select.options.length; i++) {
            if (select.options[i].value === detectedLang) {
                select.value = detectedLang;
                matchFound = true;
                break;
            }
        }

        // Gestion des alias courants si pas de match direct
        if (!matchFound) {
            const aliasMap = {
                'js': 'javascript',
                'py': 'python',
                'xml': 'html'
            };
            if (aliasMap[detectedLang]) {
                const mappedLang = aliasMap[detectedLang];
                // Vérifier si le mappedLang existe dans le select
                if (document.querySelector(`#languageSelect option[value="${mappedLang}"]`)) {
                    select.value = mappedLang;
                } else {
                    select.value = 'auto'; // Si même l'alias n'est pas trouvé, on reste sur auto
                }
            } else {
                select.value = 'auto'; // Si pas de correspondance, on reste sur auto
            }
        }
    } else {
        select.value = 'auto'; // Si rien n'est détecté, on s'assure que le select est sur auto
    }
}

/**
 * Fonction principale de comparaison.
 */
function comparerTextes() {
    // --- Détection inconditionnelle du langage à chaque clic ---
    reDetectLanguage();
    
    // On lit la valeur du select APRÈS la détection
    const selectedLanguage = document.getElementById('languageSelect').value;
    const texte1 = document.getElementById('texte1').value;
    const texte2 = document.getElementById('texte2').value;
    const ignoreCase = document.getElementById('ignoreCase').checked;
    const ignoreWhitespace = document.getElementById('ignoreWhitespace').checked;
    const lineByLine = document.getElementById('lineByLine').checked;

    const tokens1 = tokenize(texte1, ignoreWhitespace, lineByLine);
    const tokens2 = tokenize(texte2, ignoreWhitespace, lineByLine);

    const diffs = computeDiff(tokens1, tokens2, ignoreCase);

    const output1 = document.getElementById('output1');
    const output2 = document.getElementById('output2');

    let html1 = '';
    let html2 = '';
    let addedCount = 0;
    let removedCount = 0;

    // Réinitialisation pour la navigation
    diffElements = [];
    currentDiffIndex = -1;

    diffs.forEach((part, index) => {
        // Applique la coloration syntaxique avec le langage (détecté ou choisi)
        const highlightedValue = highlightSyntax(part.value, selectedLanguage);

        // Création d'un ID unique pour chaque différence pour la navigation
        const diffId = `diff-${index}`;

        const tag = lineByLine ? 'div' : 'span';
        const displayClass = lineByLine ? 'diff-line' : '';

        if (part.added) {
            html2 += `<${tag} id="${diffId}" class="added ${displayClass}">${highlightedValue || '&nbsp;'}</${tag}>`;
            if (lineByLine) html1 += `<div class="empty-line">&nbsp;</div>`;

            addedCount++;
            diffElements.push({ id: diffId, side: 'right' });
        } else if (part.removed) {
            html1 += `<${tag} id="${diffId}" class="removed ${displayClass}">${highlightedValue || '&nbsp;'}</${tag}>`;
            if (lineByLine) html2 += `<div class="empty-line">&nbsp;</div>`;

            removedCount++;
            diffElements.push({ id: diffId, side: 'left' });
        } else {
            html1 += highlightedValue;
            html2 += highlightedValue;
        }
    });

    output1.innerHTML = html1;
    output2.innerHTML = html2;

    // Mise à jour des statistiques
    document.getElementById('statAdded').textContent = addedCount;
    document.getElementById('statRemoved').textContent = removedCount;

    // Mise à jour de l'état de la navigation
    updateNavigationState();
}

/**
 * Applique la coloration syntaxique à un morceau de texte.
 * @param {string} text - Le texte à colorer.
 * @param {string} language - Le langage à utiliser.
 * @returns {string} - Le HTML du texte coloré.
 */
function highlightSyntax(text, language) {
    const escapedText = escapeHtml(text);

    if (language === 'plaintext' || language === 'auto' || !text.trim()) {
        // Si c'est 'auto' ici (pas détecté) ou plaintext, on renvoie brut
        return escapedText;
    }

    try {
        // On force le langage maintenant qu'on l'a potentiellement détecté/choisi
        return hljs.highlight(text, { language: language, ignoreIllegals: true }).value;
    } catch (e) {
        // Fallback
        return escapedText;
    }
}

/**
 * Met à jour l'état des boutons de navigation et le compteur.
 */
function updateNavigationState() {
    const totalDiffs = diffElements.length;
    const counterText = totalDiffs > 0 ? `${currentDiffIndex + 1} / ${totalDiffs}` : "0 / 0";

    document.getElementById('diffCounter').textContent = counterText;

    document.getElementById('prevDiffBtn').disabled = totalDiffs === 0 || currentDiffIndex <= 0;
    document.getElementById('nextDiffBtn').disabled = totalDiffs === 0 || currentDiffIndex >= totalDiffs - 1;
}

/**
 * Navigue vers la différence précédente ou suivante.
 * @param {number} direction - -1 pour précédent, 1 pour suivant.
 */
function navigateDiff(direction) {
    if (diffElements.length === 0) return;

    // Retire la surbrillance de la différence actuelle
    if (currentDiffIndex >= 0 && currentDiffIndex < diffElements.length) {
        const currentId = diffElements[currentDiffIndex].id;
        const el = document.getElementById(currentId);
        if (el) el.classList.remove('current-diff');
    }

    // Met à jour l'index
    currentDiffIndex += direction;

    // Garde l'index dans les bornes
    if (currentDiffIndex < 0) currentDiffIndex = 0;
    if (currentDiffIndex >= diffElements.length) currentDiffIndex = diffElements.length - 1;

    // Ajoute la surbrillance à la nouvelle différence et fait défiler
    const nextDiff = diffElements[currentDiffIndex];
    const nextEl = document.getElementById(nextDiff.id);

    if (nextEl) {
        nextEl.classList.add('current-diff');
        nextEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    updateNavigationState();
}

/**
 * Découpe le texte en tokens.
 * @param {string} text - Le texte à découper.
 * @param {boolean} ignoreWhitespace - Si vrai, réduit les espaces multiples à un seul espace.
 * @param {boolean} lineByLine - Si vrai, découpe par ligne.
 */
function tokenize(text, ignoreWhitespace, lineByLine) {
    if (lineByLine) {
        // Découpe par ligne
        let lines = text.split(/\r?\n/);
        if (ignoreWhitespace) {
            lines = lines.map(line => line.trim());
        }
        return lines;
    } else {
        if (ignoreWhitespace) {
            // Remplace les séquences d'espaces par un seul espace, puis trim
            text = text.replace(/\s+/g, ' ').trim();
        }
        // Découpe en gardant les délimiteurs (espaces, sauts de ligne)
        return text.split(/(\s+)/).filter(t => t.length > 0);
    }
}

/**
 * Calcule la différence (LCS).
 * @param {string[]} arr1 - Tokens texte 1.
 * @param {string[]} arr2 - Tokens texte 2.
 * @param {boolean} ignoreCase - Si vrai, compare sans tenir compte de la casse.
 */
function computeDiff(arr1, arr2, ignoreCase) {
    // Fonction de comparaison locale
    const isEqual = (a, b) => {
        if (ignoreCase) {
            return a.toLowerCase() === b.toLowerCase();
        }
        return a === b;
    };

    const matrix = Array(arr1.length + 1).fill(null).map(() => Array(arr2.length + 1).fill(0));

    for (let i = 1; i <= arr1.length; i++) {
        for (let j = 1; j <= arr2.length; j++) {
            if (isEqual(arr1[i - 1], arr2[j - 1])) {
                matrix[i][j] = matrix[i - 1][j - 1] + 1;
            } else {
                matrix[i][j] = Math.max(matrix[i - 1][j], matrix[i][j - 1]);
            }
        }
    }

    const diff = [];
    let i = arr1.length;
    let j = arr2.length;

    while (i > 0 || j > 0) {
        if (i > 0 && j > 0 && isEqual(arr1[i - 1], arr2[j - 1])) {
            diff.unshift({ value: arr1[i - 1], added: false, removed: false });
            i--;
            j--;
        } else if (j > 0 && (i === 0 || matrix[i][j - 1] >= matrix[i - 1][j])) {
            diff.unshift({ value: arr2[j - 1], added: true, removed: false });
            j--;
        } else if (i > 0) {
            diff.unshift({ value: arr1[i - 1], added: false, removed: true });
            i--;
        }
    }

    return diff;
}

function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, (m) => map[m]);
}
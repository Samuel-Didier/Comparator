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
 * Affiche le spinner, attend un court instant pour laisser le UI se mettre à jour,
 * puis lance la comparaison.
 */
function handleCompareClick() {
    // Affiche le spinner de chargement
    document.getElementById('loadingSpinner').classList.remove('hidden');
    document.getElementById('resultsToolbar').classList.add('hidden');
    
    // Utilise setTimeout pour permettre au navigateur d'afficher le spinner avant de bloquer le thread avec le calcul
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
    currentDiffIndex = -1;
    diffElements = [];
}

/**
 * Fonction principale de comparaison.
 */
function comparerTextes() {
    const texte1 = document.getElementById('texte1').value;
    const texte2 = document.getElementById('texte2').value;
    
    // Récupération des options
    const language = document.getElementById('languageSelect').value;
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
        // Applique la coloration syntaxique AVANT d'échapper le HTML
        const highlightedValue = highlightSyntax(part.value, language);
        
        // Création d'un ID unique pour chaque différence pour la navigation
        const diffId = `diff-${index}`;
        
        // Si on compare ligne par ligne, on s'assure que le style s'applique à toute la ligne (block)
        // Sinon, c'est inline (span)
        const tag = lineByLine ? 'div' : 'span';
        const displayClass = lineByLine ? 'diff-line' : '';

        if (part.added) {
            html2 += `<${tag} id="${diffId}" class="added ${displayClass}">${highlightedValue || '&nbsp;'}</${tag}>`;
            // Si ligne par ligne, on ajoute une ligne vide correspondante dans l'autre panneau pour garder l'alignement
            if (lineByLine) html1 += `<div class="empty-line">&nbsp;</div>`;
            
            addedCount++;
            diffElements.push({ id: diffId, side: 'right' });
        } else if (part.removed) {
            html1 += `<${tag} id="${diffId}" class="removed ${displayClass}">${highlightedValue || '&nbsp;'}</${tag}>`;
            // Si ligne par ligne, on ajoute une ligne vide correspondante dans l'autre panneau
            if (lineByLine) html2 += `<div class="empty-line">&nbsp;</div>`;

            removedCount++;
            diffElements.push({ id: diffId, side: 'left' });
        } else {
            // Texte inchangé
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
 * Applique la coloration syntaxique à un morceau de texte en utilisant Highlight.js.
 * @param {string} text - Le texte à colorer.
 * @param {string} language - Le langage à utiliser ('auto' pour la détection automatique).
 * @returns {string} - Le HTML du texte coloré.
 */
function highlightSyntax(text, language) {
    // Échapper d'abord le texte pour éviter les problèmes avec les caractères spéciaux
    const escapedText = escapeHtml(text);
    
    // Si le langage est "plaintext" ou si le texte est vide, pas besoin de colorer
    if (language === 'plaintext' || !text.trim()) {
        return escapedText;
    }

    try {
        if (language === 'auto') {
            // Détection automatique
            return hljs.highlightAuto(text).value;
        } else {
            // Langage spécifique
            return hljs.highlight(text, { language: language, ignoreIllegals: true }).value;
        }
    } catch (e) {
        // En cas d'erreur (ex: langage non supporté), retourne le texte échappé
        console.error("Erreur de coloration syntaxique:", e);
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
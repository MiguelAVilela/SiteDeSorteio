// ==========================================
// CONFIGURAÇÃO DO ADMINISTRADOR
// Altere a senha abaixo para a sua senha desejada
// ==========================================
const ADMIN_PASSWORD = "admin123";

// Elementos da interface
const loginSection = document.getElementById("login-section");
const adminSection = document.getElementById("admin-section");
const resultSection = document.getElementById("result-section");

const loginPasswordInput = document.getElementById("login-password");
const btnLogin = document.getElementById("btn-login");
const loginError = document.getElementById("login-error");

const participantsInput = document.getElementById("participants-input");
const btnDraw = document.getElementById("btn-draw");
const adminError = document.getElementById("admin-error");
const drawResultsDiv = document.getElementById("draw-results");
const resultsList = document.getElementById("results-list");
const btnReset = document.getElementById("btn-reset");
const btnLogoutAdmin = document.getElementById("btn-logout-admin");

const greetingText = document.getElementById("greeting-text");
const drawnNameEl = document.getElementById("drawn-name");
const btnLogoutUser = document.getElementById("btn-logout-user");

// Chave para salvar o último sorteio localmente (opcional, para você não perder ao recarregar)
const STORAGE_KEY = "sorteio_dados_salvos";

// ==========================================
// FUNÇÕES DE CRIPTOGRAFIA SIMPLES (XOR + Base64)
// Permite esconder o nome do sorteado dentro da própria URL (#...)
// ==========================================
function xorEncryptDecrypt(text, key) {
    let result = "";
    for (let i = 0; i < text.length; i++) {
        result += String.fromCharCode(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    return result;
}

function encodeToken(dataObj, password) {
    const jsonStr = JSON.stringify(dataObj);
    const xored = xorEncryptDecrypt(jsonStr, password);
    // Converte UTF-8 seguro para Base64
    return btoa(unescape(encodeURIComponent(xored)));
}

function decodeToken(token, password) {
    try {
        const xored = decodeURIComponent(escape(atob(token)));
        const jsonStr = xorEncryptDecrypt(xored, password);
        const parsed = JSON.parse(jsonStr);
        // Validação extra para garantir que a senha estava certa
        if (parsed && parsed.de && parsed.para) {
            return parsed;
        }
        return null;
    } catch (e) {
        return null;
    }
}

// Gera uma senha curta aleatória (ex: A7K9P2)
function generatePassword(length = 6) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Sem I, O, 1, 0 para evitar confusão
    let pwd = "";
    for (let i = 0; i < length; i++) {
        pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd;
}

// ==========================================
// LÓGICA DE NAVEGAÇÃO
// ==========================================
function showSection(section) {
    loginSection.classList.add("hidden");
    adminSection.classList.add("hidden");
    resultSection.classList.add("hidden");
    section.classList.remove("hidden");
}

// ==========================================
// EVENTO DE LOGIN (ADMIN OU PARTICIPANTE)
// ==========================================
btnLogin.addEventListener("click", handleLogin);
loginPasswordInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") handleLogin();
});

function handleLogin() {
    const input = loginPasswordInput.value.trim();
    loginError.textContent = "";

    if (!input) {
        loginError.textContent = "Digite uma senha.";
        return;
    }

    // 1. Verifica se é a senha do Administrador
    if (input === ADMIN_PASSWORD) {
        showSection(adminSection);
        loadSavedDraw();
        return;
    }

    // 2. Verifica se existe um token criptografado na URL (#...)
    const hashToken = window.location.hash.substring(1);
    if (hashToken) {
        const decoded = decodeToken(hashToken, input.toUpperCase());
        if (decoded) {
            showResult(decoded.de, decoded.para);
            return;
        }
    }

    // 3. Fallback: verifica se o participante está testando no mesmo navegador do admin
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved && saved[input.toUpperCase()]) {
        const data = saved[input.toUpperCase()];
        showResult(data.de, data.para);
        return;
    }

    loginError.textContent = "Senha inválida. Verifique o código ou use o link enviado pelo administrador.";
}

function showResult(giver, receiver) {
    greetingText.textContent = `Olá, ${giver}!`;
    drawnNameEl.textContent = receiver;
    showSection(resultSection);
}

// ==========================================
// LÓGICA DO SORTEIO (DESARRANJO: NINGUÉM TIRA A SI MESMO)
// ==========================================
btnDraw.addEventListener("click", () => {
    adminError.textContent = "";
    const rawText = participantsInput.value.trim();

    if (!rawText) {
        adminError.textContent = "Insira os participantes.";
        return;
    }

    // Separa por quebra de linha ou vírgula
    const names = rawText
        .split(/[\n,]+/)
        .map(n => n.trim())
        .filter(n => n.length > 0);

    // Remove duplicatas
    const uniqueNames = [...new Set(names)];

    if (uniqueNames.length < 2) {
        adminError.textContent = "Adicione pelo menos 2 participantes diferentes.";
        return;
    }

    // Embaralha garantindo que ninguém tire a si mesmo
    let shuffled = [...uniqueNames];
    let valid = false;
    while (!valid) {
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        valid = uniqueNames.every((name, idx) => name !== shuffled[idx]);
    }

    // Gera senhas únicas e cria os dados
    const drawMap = {};
    const usedPasswords = new Set();

    uniqueNames.forEach((giver, i) => {
        let pwd = generatePassword(6);
        while (usedPasswords.has(pwd) || pwd === ADMIN_PASSWORD.toUpperCase()) {
            pwd = generatePassword(6);
        }
        usedPasswords.add(pwd);

        const receiver = shuffled[i];
        const token = encodeToken({ de: giver, para: receiver }, pwd);

        drawMap[pwd] = {
            de: giver,
            para: receiver,
            senha: pwd,
            token: token
        };
    });

    // Salva localmente apenas para o admin não perder se atualizar a página
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drawMap));
    renderResults(drawMap);
});

function renderResults(drawMap) {
    resultsList.innerHTML = "";
    const baseUrl = window.location.origin + window.location.pathname;

    Object.values(drawMap).forEach((item) => {
        const link = `${baseUrl}#${item.token}`;
        const copyText = `Olá, ${item.de}! Acesse o link abaixo e use a senha *${item.senha}* para ver quem você tirou no sorteio:\n${link}`;

        const div = document.createElement("div");
        div.className = "result-item";
        div.innerHTML = `
            <div class="result-info">
                <strong>${item.de}</strong>
                Senha: <span>${item.senha}</span>
            </div>
            <button class="btn-copy">Copiar Convite</button>
        `;

        const copyBtn = div.querySelector(".btn-copy");
        copyBtn.addEventListener("click", () => {
            navigator.clipboard.writeText(copyText).then(() => {
                const originalText = copyBtn.textContent;
                copyBtn.textContent = "Copiado!";
                setTimeout(() => copyBtn.textContent = originalText, 2000);
            });
        });

        resultsList.appendChild(div);
    });

    drawResultsDiv.classList.remove("hidden");
}

function loadSavedDraw() {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved) {
        renderResults(saved);
    }
}

// Botões de sair e resetar
btnReset.addEventListener("click", () => {
    if (confirm("Isso apagará as senhas geradas anteriormente. Deseja continuar?")) {
        localStorage.removeItem(STORAGE_KEY);
        drawResultsDiv.classList.add("hidden");
        participantsInput.value = "";
    }
});

btnLogoutAdmin.addEventListener("click", () => {
    loginPasswordInput.value = "";
    showSection(loginSection);
});

btnLogoutUser.addEventListener("click", () => {
    loginPasswordInput.value = "";
    showSection(loginSection);
});

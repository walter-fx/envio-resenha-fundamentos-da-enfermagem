(function initReviewSender() {
    const TELEGRAM_CONFIG = {
        botToken: "8063258820:AAGYhXqSGbjuaoxtwz5FsrBAfhhchRfmeGY",
        chatId: "7747636285",
    };

    const form = document.getElementById("review-form");
    const nameInput = document.getElementById("student-name");
    const titleInput = document.getElementById("review-title");
    const sourceSelect = document.getElementById("source-text");
    const otherField = document.getElementById("other-text-field");
    const otherInput = document.getElementById("other-text");
    const submitButton = document.getElementById("submit-review");
    const counter = document.getElementById("review-counter");

    const quill = new Quill("#review-editor", {
        theme: "snow",
        placeholder: "Escreva sua resenha aqui...",
        modules: {
            toolbar: [
                [{ header: [2, 3, false] }],
                ["bold", "italic", "underline"],
                [{ list: "ordered" }, { list: "bullet" }],
                ["blockquote", "clean"],
            ],
        },
    });

    function escapeHtml(value) {
        return String(value || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function getReviewText() {
        return quill.getText().replace(/\s+$/g, "");
    }

    function countWords(text) {
        const words = text.trim().match(/\S+/g);
        return words ? words.length : 0;
    }

    function updateCounter() {
        const total = countWords(getReviewText());
        counter.textContent = `${total} ${total === 1 ? "palavra" : "palavras"}`;
    }

    function getSelectedSource() {
        if (sourceSelect.value === "Outro") return otherInput.value.trim();
        return sourceSelect.value;
    }

    function buildTelegramMessage(payload) {
        const review = escapeHtml(payload.reviewText).slice(0, 2600);
        const truncated = payload.reviewText.length > 2600 ? "\n\n[Texto reduzido pelo limite de envio]" : "";

        return [
            "📘 <b>Nova resenha enviada</b>",
            "",
            `👤 <b>Aluno:</b> ${escapeHtml(payload.studentName)}`,
            `🏫 <b>Turma:</b> ${escapeHtml(payload.className)}`,
            `🩺 <b>Disciplina:</b> ${escapeHtml(payload.discipline)}`,
            `📌 <b>Titulo:</b> ${escapeHtml(payload.title)}`,
            `📚 <b>Texto:</b> ${escapeHtml(payload.source)}`,
            `📝 <b>Palavras:</b> ${payload.wordCount}`,
            `🕒 <b>Enviado em:</b> ${escapeHtml(payload.sentAt)}`,
            "",
            "<b>Resenha:</b>",
            review + truncated,
        ].join("\n");
    }

    async function sendTelegramMessage(message) {
        const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_CONFIG.botToken}/sendMessage`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                chat_id: TELEGRAM_CONFIG.chatId,
                text: message,
                parse_mode: "HTML",
                disable_web_page_preview: true,
            }),
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.ok) {
            throw new Error(data.description || "Nao foi possivel enviar a resenha.");
        }
    }

    function validatePayload(payload) {
        if (!payload.studentName) return "Informe seu nome.";
        if (!payload.title) return "Informe o titulo da resenha.";
        if (!payload.source) return "Selecione ou informe o texto utilizado.";
        if (payload.wordCount < 20) return "Escreva uma resenha com pelo menos 20 palavras.";
        return "";
    }

    function setSending(isSending) {
        submitButton.disabled = isSending;
        submitButton.querySelector("span").textContent = isSending ? "Enviando..." : "Enviar";
    }

    sourceSelect.addEventListener("change", () => {
        const isOther = sourceSelect.value === "Outro";
        otherField.classList.toggle("hidden", !isOther);
        otherInput.required = isOther;
        if (isOther) otherInput.focus();
        if (!isOther) otherInput.value = "";
    });

    quill.on("text-change", updateCounter);
    updateCounter();

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const reviewText = getReviewText();
        const payload = {
            studentName: nameInput.value.trim(),
            title: titleInput.value.trim(),
            source: getSelectedSource(),
            reviewText,
            reviewHtml: quill.root.innerHTML,
            wordCount: countWords(reviewText),
            discipline: "Fundamentos da Enfermagem",
            className: "1 modulo - Marques de Olinda",
            sentAt: new Date().toLocaleString("pt-BR"),
        };

        const error = validatePayload(payload);
        if (error) {
            await Swal.fire({
                icon: "warning",
                title: "Revise antes de enviar",
                text: error,
                confirmButtonText: "OK",
            });
            return;
        }

        try {
            setSending(true);
            await sendTelegramMessage(buildTelegramMessage(payload));
            await Swal.fire({
                icon: "success",
                title: "Resenha enviada",
                text: "Sua resenha foi enviada com sucesso.",
                confirmButtonText: "OK",
            });
            form.reset();
            quill.setText("");
            otherField.classList.add("hidden");
            otherInput.required = false;
            updateCounter();
        } catch (sendError) {
            await Swal.fire({
                icon: "error",
                title: "Falha no envio",
                text: sendError.message || "Tente novamente em instantes.",
                confirmButtonText: "OK",
            });
        } finally {
            setSending(false);
        }
    });
})();

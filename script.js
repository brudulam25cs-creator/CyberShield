
// ==========================================
// CYBERSHIELD - MAIN JAVASCRIPT
// ==========================================

const $ = (id) => document.getElementById(id);

const API_URL = "http://127.0.0.1:5000/api/analyze";

// ==========================================
// COMMON RESULT DISPLAY
// ==========================================

function showResult(id, type, message) {
    const element = $(id);

    if (!element) return;

    element.className = "result " + type;
    element.textContent = message;
    element.style.display = "block";
}

// ==========================================
// BACKEND MESSAGE ANALYSIS
// ==========================================

async function analyseWithBackend(message, language) {
    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            message: message,
            language: language
        })
    });

    if (!response.ok) {
        throw new Error("Backend analysis failed.");
    }

    return await response.json();
}

function formatBackendResult(result, heading) {
    const indicators = result.indicators || [];

    const warningText = indicators.length > 0
        ? "Warning signs detected: " + indicators.join(", ")
        : "No listed scam indicators were found.";

    return (
        heading + "\n\n" +
        (result.heading || "Analysis complete") + "\n\n" +
        warningText + "\n\n" +
        (result.message || "Please verify the information independently.") +
        "\n\nRemember: this prototype cannot guarantee that content is safe."
    );
}

// ==========================================
// PAGE NAVIGATION
// ==========================================

function openPage(pageId) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.classList.remove("active");
    });

    const page = $(pageId);

    if (page) {
        page.classList.add("active");
    }

    const navButton = document.querySelector(
        `.nav-btn[data-page="${pageId}"]`
    );

    if (navButton) {
        navButton.classList.add("active");
    }

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", () => {
        openPage(button.dataset.page);
    });
});

document.querySelectorAll("[data-go]").forEach(card => {
    card.addEventListener("click", () => {
        openPage(card.dataset.go);
    });
});

// ==========================================
// MULTILINGUAL SCAM DETECTION
// ==========================================

$("analyseMessageBtn").addEventListener("click", async () => {
    const message = $("message").value.trim();
    const language = $("language").value;
    const button = $("analyseMessageBtn");

    if (!message) {
        showResult(
            "messageResult",
            "warning",
            "Please enter a message to analyse."
        );
        return;
    }

    button.disabled = true;
    button.textContent = "Analysing...";

    showResult(
        "messageResult",
        "warning",
        "Checking the message with CyberShield..."
    );

    try {
        const result = await analyseWithBackend(message, language);

        showResult(
            "messageResult",
            result.status,
            "Selected language: " + language + "\n\n" +
            formatBackendResult(result, "MESSAGE ANALYSIS")
        );

    } catch (error) {
        console.error("Message analysis error:", error);

        showResult(
            "messageResult",
            "warning",
            "Could not connect to the backend.\n\n" +
            "Make sure Flask is running at http://127.0.0.1:5000."
        );

    } finally {
        button.disabled = false;
        button.textContent = "Analyse Message";
    }
});

// Clear multilingual input

$("clearMessageBtn").addEventListener("click", () => {
    $("message").value = "";
    $("messageResult").textContent = "";
    $("messageResult").className = "result";
});

// ==========================================
// SCREENSHOT PREVIEW
// ==========================================

const imageUpload = $("imageUpload");

imageUpload.addEventListener("change", () => {
    const file = imageUpload.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        showResult(
            "imageResult",
            "warning",
            "Please select a valid image file."
        );
        imageUpload.value = "";
        return;
    }

    const preview = $("preview");
    const imageURL = URL.createObjectURL(file);

    if (preview.dataset.previousUrl) {
        URL.revokeObjectURL(preview.dataset.previousUrl);
    }

    preview.src = imageURL;
    preview.dataset.previousUrl = imageURL;
    preview.style.display = "block";

    $("ocrStatus").textContent = "Image uploaded. Click Analyse Screenshot.";
    $("extractedText").value = "";
    $("imageResult").textContent = "";
    $("imageResult").className = "result";
});

// ==========================================
// QR CODE DETECTION
// ==========================================

async function detectQRCode(file) {
    if (typeof jsQR === "undefined") {
        throw new Error("QR scanner library could not load.");
    }

    const bitmap = await createImageBitmap(file);

    try {
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");

        canvas.width = bitmap.width;
        canvas.height = bitmap.height;

        context.drawImage(bitmap, 0, 0);

        const imageData = context.getImageData(
            0,
            0,
            canvas.width,
            canvas.height
        );

        // First QR detection attempt
        let qrCode = jsQR(
            imageData.data,
            imageData.width,
            imageData.height
        );

        // Try again with inverted colours
        if (!qrCode) {
            qrCode = jsQR(
                imageData.data,
                imageData.width,
                imageData.height,
                {
                    inversionAttempts: "attemptBoth"
                }
            );
        }

        return qrCode ? qrCode.data.trim() : null;

    } finally {
        bitmap.close();
    }
}

// ==========================================
// SCREENSHOT ANALYSIS - QR + OCR + BACKEND
// ==========================================

$("analyseImageBtn").addEventListener("click", async () => {
    const file = $("imageUpload").files[0];
    const status = $("ocrStatus");
    const button = $("analyseImageBtn");

    if (!file) {
        showResult(
            "imageResult",
            "warning",
            "Please upload an image first."
        );
        return;
    }

    button.disabled = true;
    button.textContent = "Analysing...";

    let worker = null;

    try {

        // STEP 1: CHECK FOR QR CODE

        status.textContent = "Checking for QR code...";

        let qrContent = null;

        try {
            qrContent = await detectQRCode(file);
        } catch (qrError) {
            console.warn("QR detection issue:", qrError);
        }

        // STEP 2: QR CODE FOUND

        if (qrContent) {
            status.textContent = "QR code detected. Analysing content...";

            $("extractedText").value = qrContent;

            const result = await analyseWithBackend(
                qrContent,
                "English"
            );

            let extraNote = "";

            if (/^https?:\/\//i.test(qrContent)) {
                extraNote =
                    "\n\nQR LINK CAUTION: The destination has not been independently verified. Do not open it unless you trust the source.";
            }

            showResult(
                "imageResult",
                result.status,
                formatBackendResult(result, "QR CODE ANALYSIS") +
                "\n\nDecoded content:\n" + qrContent +
                extraNote
            );

            status.textContent = "QR code analysis complete.";
            return;
        }

        // STEP 3: NO QR CODE - USE OCR

        status.textContent = "No QR code found. Reading screenshot text...";

        if (typeof Tesseract === "undefined") {
            throw new Error("OCR library could not load.");
        }

        worker = await Tesseract.createWorker(
            ["eng", "hin", "kan"],
            1,
            {
                logger: info => {
                    if (info.status === "recognizing text") {
                        const progress = Math.round(
                            (info.progress || 0) * 100
                        );

                        status.textContent =
                            "Reading screenshot: " + progress + "%";
                    } else if (info.status) {
                        status.textContent =
                            "OCR: " + info.status + "...";
                    }
                }
            }
        );

        const { data } = await worker.recognize(file);
        const extracted = (data.text || "").trim();

        if (!extracted) {
            status.textContent = "No readable content found.";

            showResult(
                "imageResult",
                "warning",
                "No QR code or readable text was found.\n\n" +
                "Try a clearer image with larger text."
            );

            return;
        }

        // Show extracted screenshot text

        $("extractedText").value = extracted;

        status.textContent = "Text extraction complete. Checking for scam indicators...";

        // STEP 4: SEND OCR TEXT TO FLASK

        const result = await analyseWithBackend(
            extracted,
            "English"
        );

        showResult(
            "imageResult",
            result.status,
            formatBackendResult(result, "SCREENSHOT ANALYSIS") +
            "\n\nExtracted text:\n" + extracted
        );

        status.textContent = "Screenshot analysis complete.";

    } catch (error) {
        console.error("Screenshot analysis error:", error);

        status.textContent = "Analysis could not complete.";

        showResult(
            "imageResult",
            "warning",
            "Could not analyse this image.\n\n" +
            "Check your internet connection, make sure the Flask backend is running, and try again."
        );

    } finally {
        if (worker) {
            await worker.terminate();
        }

        button.disabled = false;
        button.textContent = "Analyse Screenshot";
    }
});

// ==========================================
// CLEAR SCREENSHOT
// ==========================================

$("clearImageBtn").addEventListener("click", () => {
    $("imageUpload").value = "";
    $("extractedText").value = "";

    const preview = $("preview");

    if (preview.dataset.previousUrl) {
        URL.revokeObjectURL(preview.dataset.previousUrl);
        delete preview.dataset.previousUrl;
    }

    preview.removeAttribute("src");
    preview.style.display = "none";

    $("ocrStatus").textContent = "Upload an image to begin analysis.";
    $("imageResult").textContent = "";
    $("imageResult").className = "result";
});

// ==========================================
// CYBER INCIDENT SIMULATOR
// ==========================================

const scenarios = [
    {
        title: "Suspicious Bank Message",
        description:
            "You receive a message saying your bank account will be blocked in 10 minutes. It asks you to click a link and enter your OTP.",
        options: [
            {
                text: "Click the link and enter the OTP.",
                safe: false,
                explanation:
                    "Never enter your OTP through an unexpected message link. This may be a phishing attempt."
            },
            {
                text: "Open the official banking app and check.",
                safe: true,
                explanation:
                    "Correct! Verify account messages through the official banking app or a known phone number."
            },
            {
                text: "Forward the OTP to the sender.",
                safe: false,
                explanation:
                    "Never share OTPs with anyone, even if they claim to be from your bank."
            }
        ]
    },
    {
        title: "Unknown QR Code",
        description:
            "A stranger sends you a QR code and says scanning it will give you a cash reward.",
        options: [
            {
                text: "Scan it immediately.",
                safe: false,
                explanation:
                    "Unknown QR codes may lead to fake websites or payment requests."
            },
            {
                text: "Verify the offer from its official source first.",
                safe: true,
                explanation:
                    "Correct! Verify the offer independently before scanning or opening unknown QR codes."
            },
            {
                text: "Enter your UPI PIN to receive the reward.",
                safe: false,
                explanation:
                    "A UPI PIN is used to authorise payments, not to receive money."
            }
        ]
    },
    {
        title: "Digital Arrest Threat",
        description:
            "A caller claims to be a police officer and threatens to arrest you unless you transfer money immediately.",
        options: [
            {
                text: "Transfer money to avoid arrest.",
                safe: false,
                explanation:
                    "Fraudsters use fear and urgency to pressure victims into sending money."
            },
            {
                text: "Stay calm, end the call and verify independently.",
                safe: true,
                explanation:
                    "Correct! Do not transfer money. Verify through official channels and report suspicious calls."
            },
            {
                text: "Share your identity documents with the caller.",
                safe: false,
                explanation:
                    "Do not share personal documents or financial information with an unverified caller."
            }
        ]
    },
    {
        title: "Unknown Application",
        description:
            "A website asks you to install an APK file outside the official app store to claim a prize.",
        options: [
            {
                text: "Install the APK immediately.",
                safe: false,
                explanation:
                    "Unknown APK files may contain malicious software."
            },
            {
                text: "Avoid installing it and verify the app source.",
                safe: true,
                explanation:
                    "Correct! Install apps from trusted sources and check the developer and permissions."
            },
            {
                text: "Allow every permission requested.",
                safe: false,
                explanation:
                    "Granting unnecessary permissions can expose personal information."
            }
        ]
    },
    {
        title: "Social Media Account Alert",
        description:
            "You receive an email saying your social media account will be deleted. It asks you to enter your password using a link.",
        options: [
                {
                    text: "Enter your password using the link.",
                    safe: false,
                    explanation:
                        "The link may lead to a fake login page designed to steal your password."
                },
                {
                    text: "Open the official app and check account notifications.",
                    safe: true,
                    explanation:
                        "Correct! Use the official app or website instead of unexpected email links."
                },
                {
                    text: "Send your password to customer support.",
                    safe: false,
                    explanation:
                        "Legitimate support teams should not ask you to share your password."
                }
        ]
    }
];

let scenarioIndex = 0;
let scenarioAnswered = false;

function loadScenario() {
    const scenario = scenarios[scenarioIndex];

    $("scenarioNumber").textContent =
        "SCENARIO " + (scenarioIndex + 1) + " OF " + scenarios.length;

    $("scenarioTitle").textContent = scenario.title;
    $("scenarioDescription").textContent = scenario.description;

    $("scenarioProgressBar").style.width =
        ((scenarioIndex + 1) / scenarios.length * 100) + "%";

    $("scenarioOptions").innerHTML = "";
    $("scenarioResult").textContent = "";
    $("scenarioResult").className = "result";

    $("nextScenarioBtn").hidden = true;

    scenarioAnswered = false;

    scenario.options.forEach((option, index) => {
        const button = document.createElement("button");

        button.className = "option-btn";
        button.textContent = option.text;

        button.addEventListener("click", () => {
            chooseScenarioOption(index);
        });

        $("scenarioOptions").appendChild(button);
    });
}

function chooseScenarioOption(index) {
    if (scenarioAnswered) return;

    scenarioAnswered = true;

    const scenario = scenarios[scenarioIndex];
    const selected = scenario.options[index];

    document.querySelectorAll("#scenarioOptions button").forEach(
        button => {
            button.disabled = true;
        }
    );

    if (selected.safe) {
        showResult(
            "scenarioResult",
            "safe",
            "✓ SAFE DECISION\n\n" + selected.explanation
        );
    } else {
        showResult(
            "scenarioResult",
            "danger",
            "✕ UNSAFE DECISION\n\n" + selected.explanation
        );
    }

    $("nextScenarioBtn").hidden = false;

    $("nextScenarioBtn").textContent =
        scenarioIndex === scenarios.length - 1
            ? "Restart Simulator ↻"
            : "Next Scenario →";
}

$("nextScenarioBtn").addEventListener("click", () => {
    if (scenarioIndex < scenarios.length - 1) {
        scenarioIndex++;
    } else {
        scenarioIndex = 0;
    }

    loadScenario();
});

// ==========================================
// ATTACK CHAIN VISUALIZER
// ==========================================

const attackStages = [
    {
        title: "Initial Contact",
        description:
            "The attacker sends a fake email, SMS or social media message pretending to be a trusted organisation.",
        prevention:
            "🛡 Prevention: Be careful with unexpected messages and unknown senders."
    },
    {
        title: "Creating Urgency",
        description:
            "The message may claim that your bank account will be blocked or that you have won a prize. The attacker tries to make you act quickly.",
        prevention:
            "🛡 Prevention: Do not panic. Take time to verify the information."
    },
    {
        title: "Fake Website or Link",
        description:
            "The victim is directed to a fake website that may look similar to a genuine banking or login page.",
        prevention:
            "🛡 Prevention: Check the website address and avoid suspicious links."
    },
    {
        title: "Information Theft",
        description:
            "The fake page may ask for passwords, OTPs, banking details or other personal information.",
        prevention:
            "🛡 Prevention: Never enter sensitive information on an unverified website."
    },
    {
        title: "Fraud or Account Misuse",
        description:
            "The attacker may use stolen information to access accounts, impersonate the victim or attempt financial fraud.",
        prevention:
            "🛡 Prevention: Contact your bank immediately if information has been exposed. Report cybercrime."
    }
];

let attackIndex = 0;

function loadAttackStage() {
    const stage = attackStages[attackIndex];

    $("chainCount").textContent =
        "STAGE " + (attackIndex + 1) + " OF " + attackStages.length;

    $("chainTitle").textContent = stage.title;
    $("chainDescription").textContent = stage.description;
    $("chainPrevention").textContent = stage.prevention;

    document.querySelectorAll(".chain-node").forEach((node, index) => {
        node.classList.toggle("selected", index === attackIndex);
    });

    $("chainPrev").disabled = attackIndex === 0;

    $("chainNext").textContent =
        attackIndex === attackStages.length - 1
            ? "Start Again ↻"
            : "Next Stage →";
}

document.querySelectorAll(".chain-node").forEach(node => {
    node.addEventListener("click", () => {
        attackIndex = Number(node.dataset.step);
        loadAttackStage();
    });
});

$("chainPrev").addEventListener("click", () => {
    if (attackIndex > 0) {
        attackIndex--;
        loadAttackStage();
    }
});

$("chainNext").addEventListener("click", () => {
    if (attackIndex < attackStages.length - 1) {
        attackIndex++;
    } else {
        attackIndex = 0;
    }

    loadAttackStage();
});

// ==========================================
// PERMISSION CONSEQUENCE MAPPER
// ==========================================

const permissionInfo = {
    Camera:
        "Camera access can allow an app to capture photos or videos. Give it only when the app genuinely needs this feature.",

    Microphone:
        "Microphone access can allow an app to record audio when used. Check why the app needs microphone access.",

    Contacts:
        "Contacts access can expose names, phone numbers and other saved contact details.",

    Location:
        "Location access can reveal your current or past locations. Allow it only when necessary.",

    SMS:
        "SMS access may expose text messages and OTP messages. Be especially careful when an app requests it.",

    Storage:
        "Photos and file access can expose personal documents, images and other saved information."
};

$("checkPermissionsBtn").addEventListener("click", () => {
    const selected = Array.from(
        document.querySelectorAll(".permission:checked")
    );

    if (selected.length === 0) {
        showResult(
            "permissionResult",
            "warning",
            "Please select at least one permission to view its possible consequences."
        );
        return;
    }

    const output = selected.map(item => {
        return "• " + item.value + "\n" + permissionInfo[item.value];
    }).join("\n\n");

    showResult(
        "permissionResult",
        "warning",
        "PERMISSION CONSEQUENCES\n\n" +
        output +
        "\n\nRemember: a permission is not automatically harmful. Check whether it is necessary for the app's purpose."
    );
});

$("clearPermissionsBtn").addEventListener("click", () => {
    document.querySelectorAll(".permission").forEach(item => {
        item.checked = false;
    });

    $("permissionResult").textContent = "";
    $("permissionResult").className = "result";
});

// ==========================================
// CYBER SAFETY QUIZ
// ==========================================

const quizQuestions = [
    {
        question: "What should you do if someone asks for your OTP?",
        options: [
            "Share it immediately",
            "Never share it",
            "Post it online",
            "Send it by email"
        ],
        answer: 1,
        explanation:
            "Never share your OTP with anyone. It can be used to access or authorise actions on your account."
    },
    {
        question: "What is phishing?",
        options: [
            "A computer game",
            "A method of stealing information using fake messages or websites",
            "A software update",
            "A type of antivirus"
        ],
        answer: 1,
        explanation:
            "Phishing uses fake messages or websites to trick people into revealing sensitive information."
    },
    {
        question: "What should you do with an unknown APK file?",
        options: [
            "Install it immediately",
            "Share it with friends",
            "Avoid installing it until its source is verified",
            "Allow all permissions"
        ],
        answer: 2,
        explanation:
            "Unknown APK files may contain harmful software. Use trusted sources and verify the app."
    },
    {
        question: "What is a safe way to check a bank account alert?",
        options: [
            "Click the message link",
            "Share your PIN",
            "Call the unknown sender",
            "Use the official banking app or known phone number"
        ],
        answer: 3,
        explanation:
            "Use official banking channels instead of links or phone numbers in unexpected messages."
    },
    {
        question: "What does a strong password look like?",
        options: [
            "123456",
            "Your name",
            "A long, unique password",
            "Your birth date"
        ],
        answer: 2,
        explanation:
            "Long and unique passwords make accounts harder to compromise."
    },
    {
        question: "What should you do if someone threatens you with digital arrest?",
        options: [
            "Transfer money",
            "Share your bank details",
            "Stay calm and verify through official channels",
            "Install their application"
        ],
        answer: 2,
        explanation:
            "Do not transfer money because of threats. End the suspicious call and verify independently."
    },
    {
        question: "Why should you check app permissions?",
        options: [
            "To make apps faster",
            "To understand what information an app can access",
            "To increase phone storage",
            "To change the phone colour"
        ],
        answer: 1,
        explanation:
            "Permissions control access to features and information such as contacts, camera and location."
    },
    {
        question: "What should you do before opening an unexpected QR code?",
        options: [
            "Scan it immediately",
            "Verify its source and destination",
            "Enter your UPI PIN",
            "Share it publicly"
        ],
        answer: 1,
        explanation:
            "QR codes can lead to suspicious websites or payment requests. Verify their source before opening."
    }
];

let quizIndex = 0;
let quizScore = 0;
let quizAnswered = false;

function loadQuizQuestion() {
    const question = quizQuestions[quizIndex];

    $("quizProgress").textContent =
        "QUESTION " + (quizIndex + 1) + " OF " + quizQuestions.length;

    $("quizScoreLive").textContent = "Score: " + quizScore;

    $("quizProgressBar").style.width =
        ((quizIndex + 1) / quizQuestions.length * 100) + "%";

    $("quizQuestion").textContent = question.question;

    $("quizOptions").innerHTML = "";
    $("quizFeedback").textContent = "";
    $("quizFeedback").className = "result";

    $("quizNext").hidden = true;
    $("restartQuiz").hidden = true;

    quizAnswered = false;

    question.options.forEach((option, index) => {
        const button = document.createElement("button");

        button.className = "option-btn";
        button.textContent = option;

        button.addEventListener("click", () => {
            chooseQuizAnswer(index);
        });

        $("quizOptions").appendChild(button);
    });
}

function chooseQuizAnswer(selectedIndex) {
    if (quizAnswered) return;

    quizAnswered = true;

    const question = quizQuestions[quizIndex];
    const correct = selectedIndex === question.answer;

    if (correct) {
        quizScore++;

        showResult(
            "quizFeedback",
            "safe",
            "✓ CORRECT ANSWER\n\n" + question.explanation
        );

    } else {
        showResult(
            "quizFeedback",
            "danger",
            "✕ INCORRECT ANSWER\n\n" +
            "Correct answer: " + question.options[question.answer] +
            "\n\n" + question.explanation
        );
    }

    $("quizScoreLive").textContent = "Score: " + quizScore;

    document.querySelectorAll("#quizOptions button").forEach(
        (button, index) => {
            button.disabled = true;

            if (index === question.answer) {
                button.classList.add("correct");
            } else if (index === selectedIndex) {
                button.classList.add("incorrect");
            }
        }
    );

    if (quizIndex === quizQuestions.length - 1) {
        $("quizNext").hidden = true;
        $("restartQuiz").hidden = false;

        $("quizFeedback").textContent +=
            "\n\nQUIZ COMPLETED!\nYour final score: " +
            quizScore + " / " + quizQuestions.length;

    } else {
        $("quizNext").hidden = false;
    }
}

$("quizNext").addEventListener("click", () => {
    if (quizIndex < quizQuestions.length - 1) {
        quizIndex++;
        loadQuizQuestion();
    }
});

$("restartQuiz").addEventListener("click", () => {
    quizIndex = 0;
    quizScore = 0;
    loadQuizQuestion();
});

// ==========================================
// INITIALISE ALL FEATURES
// ==========================================

loadScenario();
loadAttackStage();
loadQuizQuestion();

console.log("CyberShield JavaScript loaded successfully.");

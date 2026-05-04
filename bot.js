require("dotenv").config();
const TelegramBot = require("node-telegram-bot-api");
const mongoose = require("mongoose");

const bot = new TelegramBot(process.env.BOT_TOKEN, { polling: true });

// same DB models
const User = mongoose.models.User || mongoose.model("User", {
  userId: String,
  balance: { type: Number, default: 0 },
  energy: { type: Number, default: 60 }
});

const Withdraw = mongoose.model("Withdraw", {
  userId: String,
  address: String,
  amount: Number,
  status: { type: String, default: "pending" }
});

let step = {};

// start withdraw
bot.onText(/withdraw/, async (msg) => {
  let user = await User.findOne({ userId: msg.from.id });

  if (!user || user.balance <= 0) {
    return bot.sendMessage(msg.chat.id, "❌ Your balance is 0");
  }

  step[msg.from.id] = { stage: "address" };

  bot.sendMessage(msg.chat.id, "🌐 Network: TON\nSend your address:");
});

// message flow
bot.on("message", async (msg) => {
  let s = step[msg.from.id];
  if (!s) return;

  // address
  if (s.stage === "address") {
    s.address = msg.text;

    let user = await User.findOne({ userId: msg.from.id });

    bot.sendMessage(msg.chat.id, `Your balance: ${user.balance}\nEnter amount:`);

    s.stage = "amount";
    return;
  }

  // amount
  if (s.stage === "amount") {
    let amount = parseInt(msg.text);

    let user = await User.findOne({ userId: msg.from.id });

    if (amount > user.balance) {
      return bot.sendMessage(msg.chat.id, "❌ Not enough balance");
    }

    let req = await Withdraw.create({
      userId: msg.from.id,
      address: s.address,
      amount
    });

    bot.sendMessage(msg.chat.id, "✅ Request sent to admin");

    bot.sendMessage(
      process.env.ADMIN_ID,
      `🦁 Withdraw Request
ID: ${req._id}
User: ${msg.from.id}
Amount: ${amount}
Address: ${s.address}

Approve: /approve ${req._id}
Reject: /reject ${req._id}`
    );

    step[msg.from.id] = null;
  }
});

// approve
bot.onText(/approve (.+)/, async (msg, match) => {
  if (msg.from.id != process.env.ADMIN_ID) return;

  let req = await Withdraw.findById(match[1]);
  if (!req) return;

  req.status = "approved";
  await req.save();

  bot.sendMessage(req.userId, "✅ Withdraw Approved");
});

// reject
bot.onText(/reject (.+)/, async (msg, match) => {
  if (msg.from.id != process.env.ADMIN_ID) return;

  let req = await Withdraw.findById(match[1]);
  if (!req) return;

  req.status = "rejected";
  await req.save();

  bot.sendMessage(req.userId, "❌ Withdraw Rejected");
});
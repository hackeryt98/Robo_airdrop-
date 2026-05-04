require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

// Mongo connect
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("Mongo Connected"))
  .catch(err => console.log(err));

// ================= MODELS =================

const User = mongoose.model("User", {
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

//  NEW MODEL
const Setting = mongoose.model("Setting", {
  key: String,
  value: Boolean
});

// ================= ROUTES =================

// test
app.get("/", (req, res) => {
  res.send("Lion backend running");
});

//  GET SETTINGS
app.get("/settings", async (req, res) => {
  let s = await Setting.findOne({ key: "withdraw" });

  if (!s) {
    s = await Setting.create({ key: "withdraw", value: false });
  }

  res.json({ withdraw: s.value });
});

//  ADMIN CONTROL
app.post("/admin/withdraw", async (req, res) => {
  const { status, adminId } = req.body;

  if (adminId != process.env.ADMIN_ID) {
    return res.send("Not admin");
  }

  let s = await Setting.findOne({ key: "withdraw" });

  if (!s) {
    s = await Setting.create({ key: "withdraw", value: status });
  } else {
    s.value = status;
    await s.save();
  }

  res.json({ success: true });
});

// create/get user
app.post("/user", async (req, res) => {
  let user = await User.findOne({ userId: req.body.userId });

  if (!user) {
    user = await User.create({ userId: req.body.userId });
  }

  res.json(user);
});

// mining
app.post("/mine", async (req, res) => {
  let user = await User.findOne({ userId: req.body.userId });

  if (!user) return res.send("No user");
  if (user.energy <= 0) return res.send("No energy");

  user.energy--;
  user.balance += 8;

  await user.save();

  res.json(user);
});

// withdraw request
app.post("/withdraw", async (req, res) => {
  const { userId, amount, address } = req.body;

  let user = await User.findOne({ userId });

  if (!user) return res.send("No user");
  if (amount > user.balance) return res.send("Not enough balance");

  user.balance -= amount;
  await user.save();

  let w = await Withdraw.create({
    userId,
    address,
    amount
  });

  res.json({ success: true, id: w._id });
});

// ================= START =================

app.listen(3000, () => console.log("Server running"));

// BOT START
require("./bot");
import Razorpay from "razorpay";
import { asyncHandler } from "../utils/index.js";
import { User } from "../model/user.model.js";
import crypto from "crypto";
import dotenv from "dotenv";
// import Cookies from "nodemailer/lib/fetch/cookies.js";
// import { response } from "express";
dotenv.config({});
export const instance = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const paymentProcess = asyncHandler(async (req, res) => {
    const { amount } = req.body;
    const receiptid =
        "recipt_" +
        Math.round(Math.random() * 100) +
        "_" +
        Math.round(Math.random() * 1000);
    console.log(receiptid);
    console.log(amount);

    const options = {
        // amount: Number(amount),
        amount: Number(amount) >= Number(100) ? Number(amount) : Number(100), // amount should be atleast 100 as it is in paise
        currency: "INR",
        receipt: receiptid,
        // here we can add some data to share
        notes: {
            amount,
            receiptid,
        },
    };
    const order = await instance.orders.create(options);
    // console.log(order);
    return res.status(200).json({ sucess: true, order });
});

const getKey = asyncHandler(async (req, res) => {
    return res.status(200).json({
        key: process.env.RAZORPAY_KEY_ID,
    });
});

const paymentVerification = async (req, res) => {
    // console.log(req);
    const { razorpay_payment_id, razorpay_order_id, razorpay_signature } =
        req.body;
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(body.toString())
        .digest("hex");

    // console.log("razorpay signature",razorpay_signature);
    // console.log("expected signature", expectedSignature);
    const isAuthentic = expectedSignature === razorpay_signature;
    if (!isAuthentic) {
        return res.status(400).json({
            success: false,
            message: "Invalid payment signature",
        });
    }
    const user = req.user;
    console.log("user from payment controller", user);
    const premiumUser = await User.findById(user._id).select("-password");
    const response = premiumUser.makeUserPremium();
    console.log(response);
    const accessToken = await premiumUser.generateAcessToken();
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    return res
        .cookie("accessToken", accessToken, {
            httpOnly: true,
            secure: true,
            sameSite: "none",
        })
        .redirect(
            `${frontendUrl}/paymentSuccess?reference=${razorpay_payment_id}`,
        );
};

export { paymentProcess, getKey, paymentVerification };

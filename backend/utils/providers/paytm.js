const ORDER_LIST_URL = "https://dashboard.paytm.com/api/v4/order/list";
const USER_AGENT =
	"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";

const toIst = (date) =>
	new Date(date.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 19) + "+05:30";

export const fetchPaytmOrders = async ({ hoursBack = 24, pageSize = 50 } = {}) => {
	const session = process.env.PAYTM_SESSION;
	const xsrf = process.env.PAYTM_XSRF_TOKEN;
	const now = new Date();

	const response = await fetch(ORDER_LIST_URL, {
		method: "POST",
		headers: {
			accept: "application/json",
			"content-type": "application/json",
			origin: "https://dashboard.paytm.com",
			referer: "https://dashboard.paytm.com/next/transactions",
			"user-agent": USER_AGENT,
			"x-xsrf-token": xsrf,
			cookie: `SESSION=${session}; UMP_SESSION=${session}; XSRF-TOKEN=${xsrf}`,
		},
		body: JSON.stringify({
			bizTypeList: ["ACQUIRING"],
			pageSize,
			pageNum: 1,
			orderCreatedStartTime: toIst(new Date(now.getTime() - hoursBack * 60 * 60 * 1000)),
			orderCreatedEndTime: toIst(now),
			orderStatusList: ["SUCCESS"],
			isSort: true,
		}),
	});

	const text = await response.text();
	let data;
	try {
		data = JSON.parse(text);
	} catch {
		throw new Error(`PAYTM SESSION EXPIRED/INVALID (HTTP ${response.status}): ${text.slice(0, 120)}`);
	}
	if (data.resultInfo?.resultStatus !== "S") {
		throw new Error(
			`PAYTM DASHBOARD API ERROR: ${data.resultInfo?.resultCode} ${data.resultInfo?.resultMsg}`
		);
	}
	return data.orderList || [];
};

export const getPaytmStatus = async (merchantId, orderId, amount) => {
	try {
		const orders = await fetchPaytmOrders();
		const order = orders.find((o) => o.merchantTransId === orderId);
		const paidPaise = Number(order?.payAmount?.value);
		const paid = order?.orderStatus === "SUCCESS" && paidPaise === Math.round(Number(amount) * 100);

		return {
			status: paid ? "success" : "pending",
			utr: paid ? order.reconId || null : null,
			txnTime: paid ? new Date(order.orderCompletedTime || order.orderCreatedTime) : null,
			rawResponse: order || null,
		};
	} catch (error) {
		console.error("Paytm Status Check Error:", error.message);
		return {
			status: "pending",
			utr: null,
			txnTime: null,
			rawResponse: null,
		};
	}
};

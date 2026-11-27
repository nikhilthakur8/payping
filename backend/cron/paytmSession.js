import cron from "node-cron";
import { fetchPaytmOrders } from "../utils/providers/paytm.js";

const startedAt = Date.now();
let alive = null;

const check = async () => {
	try {
		await fetchPaytmOrders({ hoursBack: 1, pageSize: 1 });
		if (alive !== true) console.log("[paytm-session] session OK");
		alive = true;
	} catch (error) {
		if (alive !== false) {
			const mins = Math.round((Date.now() - startedAt) / 60000);
			console.error(`[paytm-session] ${error.message} (detected ~${mins} min after start)`);
		}
		alive = false;
	}
};

// Every 5 minutes: keeps the dashboard session warm and logs once when it dies
const paytmSessionJob = cron.schedule("*/5 * * * *", check);
check();

export default paytmSessionJob;

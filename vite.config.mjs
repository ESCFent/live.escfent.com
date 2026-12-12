import "dotenv/config";
import ical from "node-ical";
import { parseHTML } from "linkedom";
import sharp from "sharp";
import htmlMinifier from "vite-plugin-html-minifier";
import handlebars from "vite-plugin-handlebars";

let events = [];

const rawEvents = await ical.async.fromURL(process.env.CALENDAR_URL);
for (const rawEvent of Object.values(rawEvents).filter(entry => entry.type === "VEVENT" && entry.end > new Date() && !entry.summary.startsWith("* ")).toSorted((a, b) => a.start - b.start)) {
	let event = {};
	event.title = rawEvent.summary.split(" - ")[0].trim();
	event.subtitle = rawEvent.summary.split(" - ")[1].trim();
	event.start = new Date(rawEvent.start).toISOString();
	if (new Date(rawEvent.start).getTime() != new Date(rawEvent.end).getTime()) event.end = new Date(rawEvent.end).toISOString();

	const rawAdditionalInfo = parseHTML(`<html><body>${rawEvent.description.replaceAll("\n", "<br>")}</body></html>`).document.body.innerText.split("\n");
	const fetchRawInfo = entry => {
	    const infoResult = rawAdditionalInfo.filter(result => result.startsWith(`${entry}: `)).map(result => result.replace(`${entry}: `, "")) ?? null;
	    return infoResult.length > 0 ? { [entry]: infoResult.length === 1 ? infoResult[0] : infoResult } : {};
	};

	if (fetchRawInfo("image").image) {
		const image = await fetch(fetchRawInfo("image").image).then(response => response.arrayBuffer());
	    const resized = await sharp(image).resize({ width: 400 }).avif().toBuffer();
	    const resizedURL = `data:image/avif;base64,${resized.toString("base64")}`;
	    event.image = resizedURL;
	};

	event = {
		...event,
		...fetchRawInfo("poster"),
		streams: {
			...fetchRawInfo("youtube"),
			...fetchRawInfo("twitch"),
			...(
				// fuck this stupid ass programming language why isn't there a function to check if an object is empty
				Object.keys(fetchRawInfo("website")).length != 0
					?
						{
							website: [fetchRawInfo("website").website].flatMap(el => el).map(stream => {
							    const name = stream.split(" | ")[0];
							    const urls = stream.split(" | ").slice(1);
							    return { name, urls };
							})
						}
					: {}
			),
		}
	};
	events.push(event);
};

const addCloudflareAnalytics = () => {
	return {
		enforce: "pre",
		transformIndexHtml: {
			order: "pre",
			handler(html) {
				return html.replace("</body>", `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${process.env.CLOUDFLARE_ANALYTICS}"}'></script></body>`);
			}
		}
	};
};


export default {
    plugins: [(process.env.CLOUDFLARE_ANALYTICS ? addCloudflareAnalytics() : null), handlebars({
        context: { events },
        helpers: {
        	join: array => array.join(" | "),
			fixtitle: title => title.replace(" ", "&nbsp; "),
			preliminary: (start, end) => {
				const timeZone = "Europe/Rome";
				const dateFormat = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone });
				const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone });

				const startTime = new Date(start);
				const endTime = end ? new Date(end) : undefined;

				return `${dateFormat.format(startTime)} <span>•</span> <b>${timeFormat.format(startTime)}</b>${endTime ? ` - <b>${timeFormat.format(endTime)}</b>` : ""}`;
			}
        }
    }), htmlMinifier({ minify: true })],
};
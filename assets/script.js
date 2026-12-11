await import("../node_modules/shaka-player/dist/shaka-player.ui");

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const dateFormat = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone });

for (const event of document.querySelectorAll(".event")) {
	const time = event.querySelector(".event-time h2");
	const startTime = new Date(time.dataset.start);

	const alreadyAvailable = startTime < new Date();
	const millisecondsToShow = startTime.getTime() - Date.now();
	if (millisecondsToShow < 2 ** 31) setTimeout(() => {
		event.querySelectorAll(".stream.website").forEach(stream => {
			if (alreadyAvailable) stream.style.transition = "none";
			stream.removeAttribute("disabled");
			stream.removeAttribute("title");
		});
	}, millisecondsToShow);
	const endTime = time.dataset.end ? new Date(time.dataset.end) : undefined;

	time.innerHTML = `${dateFormat.format(startTime)} <span>•</span> <b>${timeFormat.format(startTime)}</b>${endTime ? ` - <b>${timeFormat.format(endTime)}</b>` : ""}`;
};

document.addEventListener("shaka-ui-loaded", async () => {
	const video = document.querySelector("video");
	const player = video.ui.getControls().getPlayer();

	let apiRetryTimeout;
	player.getNetworkingEngine().registerRequestFilter((type, request) => {
		if (type === 1 && request.uris[0] === "https://slates.escfent.com/error.ts") {
			clearInterval(apiRetryTimeout);
			apiRetryTimeout = setTimeout(async () => {
				if (document.body.classList.contains("playing")) {
					const shakaTitle = document.querySelector(".shaka-content-title").innerHTML;
					await player.load(player.getAssetUri());
					document.querySelector(".shaka-content-title").innerHTML = shakaTitle;
				};
			}, 5500);
		};
	});

	player.configure({
        streaming: {
            retryParameters: {
                maxAttempts: 1
            }
        },
        manifest: {
            retryParameters: {
                maxAttempts: 1
            }
        }
    });

	document.querySelector(".shaka-content-title").insertAdjacentHTML("beforebegin", `<a><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" d="m7.825 13l5.6 5.6L12 20l-8-8l8-8l1.425 1.4l-5.6 5.6H20v2z"/></svg></a>`);
	document.querySelector(".shaka-top-controls a").addEventListener("click", () => {
		document.body.classList.remove("playing");
		document.querySelector(".shaka-controls-container").setAttribute("shown", true);
		setTimeout(() => player.unload(), 500);
	});

	document.querySelectorAll(".stream.website").forEach(stream => {
		const streams = stream.dataset.urls.split(" | ");
		const show = stream.dataset.show;
		const poster = stream.dataset.poster;

		stream.addEventListener("click", async () => {
			if (stream.getAttribute("disabled") === null) {
				if (poster) video.poster = poster;
				video.muted = true;
				setTimeout(() => video.muted = false, 500);

				document.body.classList.add("playing");
				const startStream = async (currentStream) => {
					if (currentStream <= streams.length - 1) {
						await player.load(streams[currentStream]).catch(() => startStream(currentStream + 1));
						document.querySelector(".shaka-content-title").innerHTML = `<span>You’re watching</span><b>${show}</b>`;
					} else {
						alert("This stream is not working at the moment.");
					};
				};
				startStream(0);
			} else alert("This stream will automatically become available once the show starts. Stay tuned!");
		});

		stream.removeAttribute("data-urls");
		stream.removeAttribute("data-show");
		stream.removeAttribute("data-poster");
	});
});

// professional email obfuscating going on here
document.querySelector("[href^=mailto]").href = document.querySelector("[href^=mailto]").href.replace("dumbassbot@escfent.com", atob(atob("WkcxallVQmxjMk5tWlc1MExtTnZiUT09")));
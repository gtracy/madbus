export const FAQ_ITEMS = [
    {
        question: 'What is MadTransit?',
        answer: 'MadTransit is a minimalist, commuter-built real-time bus arrival tracker for Madison Metro Transit in Madison, WI. It is designed to show your next bus countdown immediately without clutter or extra taps.',
    },
    {
        question: 'How do I add or edit stops in the stop list dropdown menu?',
        answer: 'Tap the stop name in the top bar to open the stop list dropdown menu. Select Add to browse the interactive stop map and bookmark new stops, or select Edit to remove stops from your list.',
        steps: [
            {
                label: 'Add a stop',
                text: 'Open the stop list dropdown in the top bar and tap Add (or visit Stop Map). Tap any bus icon on the map, then tap Add in the popup to save it to your stop list. Saved stops appear in red on the map.',
            },
            {
                label: 'Remove a stop',
                text: 'Open the stop list dropdown, tap Edit, tap the trash icon next to any stop you want to remove, and tap Done. You can also tap a red saved stop on the Stop Map and select Remove. (If you remove every stop, the default stops are restored.)',
            },
            {
                label: 'Switch stops',
                text: 'Open the stop list dropdown and tap any saved stop to view its live arrivals.',
            },
        ],
        images: [
            {
                src: '/img/faq-stop-dropdown.png',
                width: 886,
                height: 766,
                alt: 'MadTransit stop list dropdown menu showing saved stops with Add and Edit options',
                caption: 'Open the stop list dropdown in the top bar to switch stops, Add new ones, or Edit your list.',
            },
            {
                src: '/img/faq-map-add-stop.png',
                width: 880,
                height: 970,
                alt: 'Madison Metro Bus Stop Map with a stop popup showing the Add bookmark button and a red saved stop icon',
                caption: 'On the Stop Map, saved stops appear in red. Tap any bus icon and select Add (or Remove) to update your stop list.',
            },
        ],
    },
    {
        question: 'How often do arrival times update?',
        answer: 'Arrival countdowns refresh automatically every 30 seconds, tracked by the circular countdown timer in the top-right corner of the arrivals screen.',
    },
    {
        question: 'How do I install MadTransit on my phone?',
        answer: 'MadTransit is a Progressive Web App (PWA) you can add to your home screen without an app store. On iOS Safari, tap the Share button and choose Add to Home Screen. On Android Chrome, tap the browser menu (or the Install button in the footer) and choose Add to Home screen or Install app.',
    },
    {
        question: 'Does MadTransit require an account or track my bookmarks?',
        answer: 'No account or sign-in is required. Your bookmarked bus stops are stored locally in your browser using localStorage and stay on your device.',
    },
    {
        question: 'Is MadTransit affiliated with Madison Metro Transit?',
        answer: 'No. MadTransit is an independent, unofficial project built by a Madison commuter and is not affiliated with or endorsed by Madison Metro Transit or the City of Madison. Real-time arrival predictions and stop information are sourced from Madison Metro Transit public transit data.',
    },
];

export function getFaqAnswerText(item) {
    if (!item.steps || item.steps.length === 0) {
        return item.answer;
    }
    const stepsText = item.steps.map(({ label, text }) => `${label}: ${text}`).join(' ');
    return `${item.answer} ${stepsText}`;
}

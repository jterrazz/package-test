// The website fixture — a deliberately representative mini-site for the
// website specification specs: full head surface (canonical, hreflang, OG,
// JSON-LD), a form with client behavior, a permanent redirect, robots.txt,
// and a console-noisy page. Zero dependencies; it binds port 0 and prints the
// port it got.
import { createServer } from 'node:http';

const head = (title, path) => `
    <title>${title}</title>
    <meta name="description" content="A tiny site the specs can trust.">
    <meta property="og:title" content="${title}">
    <meta property="og:image" content="https://site.test/assets/card.png">
    <link rel="canonical" href="https://site.test${path}">
    <link rel="alternate" hreflang="en" href="https://site.test${path}">
    <link rel="alternate" hreflang="fr" href="https://site.test/fr${path}">
    <link rel="alternate" hreflang="x-default" href="https://site.test${path}">`;

// A week drawn as ONE image whose ten squares are found under the pointer,
// as a calendar grid is: the log reads where the press landed, each square a
// move passed over (or `out` past the grid, where its pointer capture keeps
// the moves coming), and where the release landed. `delay` draws it late.
const grid = (delay) => `<!doctype html><html lang="en"><head><title>Fixture — Grid</title>
    <style>#week { display: flex; width: 200px; } #week span { width: 20px; height: 20px; }</style>
    </head><body>
    <p id="log">idle</p>
    <script>
        const draw = () => {
            const week = document.createElement('div');
            week.id = 'week';
            week.setAttribute('role', 'img');
            week.setAttribute('aria-label', 'Week');
            week.dataset.testid = 'week';
            for (let day = 1; day <= 10; day += 1) {
                const square = document.createElement('span');
                square.dataset.day = String(day);
                week.append(square);
            }
            const log = [];
            let last = null;
            const under = (event) =>
                document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-day]')?.dataset.day ?? 'out';
            const write = () => { document.getElementById('log').textContent = log.join(' · '); };
            week.addEventListener('pointerdown', (event) => {
                week.setPointerCapture(event.pointerId);
                last = under(event);
                log.push('down ' + last);
                write();
            });
            week.addEventListener('pointermove', (event) => {
                if (last === null || under(event) === last) return;
                last = under(event);
                log.push(last);
                write();
            });
            week.addEventListener('pointerup', (event) => {
                log.push('up ' + under(event));
                last = null;
                write();
            });
            document.body.prepend(week);
        };
        ${delay === 0 ? 'draw();' : `setTimeout(draw, ${delay});`}
    </script>
    </body></html>`;

const pages = {
    '/grid': grid(0),
    '/grid-late': grid(500),
    '/': `<!doctype html><html lang="en"><head>${head('Fixture: Home', '/')}
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"Fixture","url":"https://site.test"}</script>
    </head><body>
    <h1>Welcome</h1>
    <a href="/articles">Articles</a>
    <form>
        <label for="email">Email</label>
        <input id="email" type="email">
        <label for="channel">Channel</label>
        <select id="channel">
            <option value="x">X</option>
            <option value="linkedin">LinkedIn</option>
        </select>
        <label class="field"><span>Topic</span>
            <select id="topic">
                <option value="news">News</option>
                <option value="opinion">Opinion</option>
            </select>
        </label>
        <button type="button" id="subscribe">Subscribe</button>
        <button type="button" id="clear" disabled>Clear</button>
    </form>
    <p id="confirmation" hidden>Thanks for subscribing</p>
    <script>
        document.getElementById('subscribe').addEventListener('click', () => {
            document.getElementById('confirmation').hidden = false;
            document.getElementById('clear').disabled = false;
        });
    </script>
    </body></html>`,
    '/articles': `<!doctype html><html lang="en"><head>${head('Fixture — Articles', '/articles')}
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"Blog","name":"All articles"}</script>
    </head><body><h1>All articles</h1><a href="/">Home</a></body></html>`,
    // The page whose content IS the moment it was opened: a site's own script
    // reading `Date` is what `.clock()` pins, and only the page's clock can.
    '/clock': `<!doctype html><html lang="en"><head>${head('Fixture — Clock', '/clock')}
    </head><body><h1>Clock</h1><p id="now">unset</p>
    <script>document.getElementById('now').textContent = new Date().toISOString();</script>
    </body></html>`,
    // A page that reads web storage when its first script runs: what the chain
    // seeded, nothing, or the error name when the browser refuses the read.
    '/storage': `<!doctype html><html lang="en"><head>${head('Fixture — Storage', '/storage')}
    </head><body><h1>Storage</h1><p id="theme">unset</p><p id="draft">unset</p>
    <script>
    try {
        document.getElementById('theme').textContent = localStorage.getItem('theme') ?? 'none';
        document.getElementById('draft').textContent = sessionStorage.getItem('draft') ?? 'none';
    } catch (error) {
        document.getElementById('theme').textContent = error.name;
        document.getElementById('draft').textContent = error.name;
    }
    </script>
    </body></html>`,
    // What the site was STARTED with: the URL of the process declared beside
    // it, and the run id the specification minted — neither of them sampled here.
    '/services': `<!doctype html><html lang="en"><head>${head('Fixture — Services', '/services')}
    </head><body><h1>Services</h1>
    <p id="api">${process.env.API_URL ?? 'unset'}</p>
    <p id="run">${process.env.TEST_RUN_ID ?? 'unset'}</p>
    </body></html>`,
    // The FRAMEWORK's own page: the two metas a view-transitions router writes
    // into every head, which no spec ever asked for and no token can name — the
    // runner's `transform` is the door that drops them before a comparison.
    '/framework': `<!doctype html><html lang="en"><head>${head('Fixture — Framework', '/framework')}
    <meta name="framework-transitions-enabled" content="">
    <meta name="framework-transitions-fallback" content="animate">
    </head><body><h1>Framework</h1></body></html>`,
    '/noisy': `<!doctype html><html lang="en"><head><title>Fixture — Noisy</title></head>
    <body><h1>Noisy</h1><script>console.log('hello'); console.error('boom');</script></body></html>`,
    // The ambiguity fixture: "Articles" appears three times — twice as the
    // WHOLE accessible name in two landmarks, once only as a substring ("Read
    // Articles"). The first pair is what target-matches-one-element refuses to guess between; the third
    // is what a substring match would fold in silently.
    '/ambiguous': `<!doctype html><html lang="en"><head>${head('Fixture — Ambiguous', '/ambiguous')}
    </head><body>
    <nav aria-label="Main"><a href="/articles">Articles</a></nav>
    <main>
        <h1>Ambiguous</h1>
        <a href="/articles">Read Articles</a>
        <section aria-label="Series"><a href="/articles/2">Part 2</a></section>
        <button type="button" aria-label="Delete post">Delete</button>
    </main>
    <dialog open><button type="button">Delete post</button></dialog>
    <footer><a href="/articles">Articles</a></footer>
    </body></html>`,
    // Every landmark and container the element vocabulary names, and the
    // controls the four remaining verbs drive: a checkbox, a field answered
    // by a key, a button that explains itself on hover.
    '/landmarks': `<!doctype html><html lang="en"><head>${head('Fixture — Landmarks', '/landmarks')}
    </head><body>
    <header><h1>Landmarks</h1></header>
    <main>
        <h2>Scores</h2>
        <table aria-label="Scores">
            <tr><th>Player</th><th>Score</th></tr>
            <tr><td>Alice</td><td>3</td></tr>
        </table>
        <ul aria-label="Tags"><li>news</li><li>opinion</li></ul>
        <p role="status">Saved</p>
        <form aria-label="Subscribe">
            <label><input type="checkbox" id="terms"> Accept terms</label>
            <label for="name">Name</label>
            <input id="name">
        </form>
        <p id="accepted" hidden>Terms accepted</p>
        <p id="greeting" hidden></p>
        <div role="search"><label for="query">Query</label><input id="query" type="search"></div>
        <button type="button" id="help">Help</button>
        <p id="tooltip" hidden>Help is on its way</p>
        <div data-testid="chart"><canvas width="10" height="10"></canvas></div>
    </main>
    <aside aria-label="Related"><a href="/articles">Articles</a></aside>
    <dialog open aria-label="Cookies"><p>We keep none</p></dialog>
    <footer><p>Fixture footer</p></footer>
    <script>
        document.getElementById('terms').addEventListener('change', (event) => {
            document.getElementById('accepted').hidden = !event.target.checked;
        });
        document.querySelector('form').addEventListener('submit', (event) => {
            event.preventDefault();
        });
        document.getElementById('name').addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                const greeting = document.getElementById('greeting');
                greeting.textContent = 'Hello, ' + event.target.value;
                greeting.hidden = false;
            }
        });
        document.getElementById('help').addEventListener('mouseenter', () => {
            document.getElementById('tooltip').hidden = false;
        });
    </script>
    </body></html>`,
    // A search landmark the HTML `<search>` element carries, with no `role`
    // attribute to spell it — and a "Go" button inside it and outside it.
    '/search': `<!doctype html><html lang="en"><head>${head('Fixture — Search', '/search')}
    </head><body>
    <h1>Search</h1>
    <search aria-label="Site"><label for="site-query">Query</label><input id="site-query" type="search"><button type="button">Go</button></search>
    <main><button type="button">Go</button></main>
    </body></html>`,
    // Three "Remove" buttons, each in a `<section>`: one named by its label,
    // one by the heading it points at, one unnamed — no region at all.
    '/regions': `<!doctype html><html lang="en"><head>${head('Fixture — Regions', '/regions')}
    </head><body>
    <main>
        <h1>Regions</h1>
        <section aria-label="Orders"><button type="button">Remove</button></section>
        <section aria-labelledby="returns-title"><h2 id="returns-title">Returns</h2><button type="button">Remove</button></section>
        <section><button type="button">Remove</button></section>
    </main>
    </body></html>`,
    // A "Home" link in a list the nav holds, the list carrying a role of its
    // own, and another "Home" in the footer.
    '/listed': `<!doctype html><html lang="en"><head>${head('Fixture — Listed', '/listed')}
    </head><body>
    <nav><ul role="list"><li><a href="/">Home</a></li></ul></nav>
    <main><h1>Listed</h1></main>
    <footer><a href="/">Home</a></footer>
    </body></html>`,
    // A confirm sheet hidden until a destructive button asks for it: an
    // alertdialog named by its title and described by its consequence.
    '/confirm': `<!doctype html><html lang="en"><head>${head('Fixture — Confirm', '/confirm')}
    </head><body>
    <main><h1>Machines</h1><button type="button" id="delete">Delete machine</button></main>
    <div role="alertdialog" id="sheet" aria-labelledby="sheet-title" aria-describedby="sheet-consequence" hidden>
        <h2 id="sheet-title">Delete machine?</h2>
        <p id="sheet-consequence">Its disk and its snapshots are erased.</p>
        <button type="button" id="cancel">Cancel</button>
    </div>
    <script>
        document.getElementById('delete').addEventListener('click', () => {
            document.getElementById('sheet').hidden = false;
        });
        document.getElementById('cancel').addEventListener('click', () => {
            document.getElementById('sheet').hidden = true;
        });
    </script>
    </body></html>`,
    // A page whose script throws, with nothing to catch it and nothing logged.
    '/thrown': `<!doctype html><html lang="en"><head><title>Fixture — Thrown</title></head>
    <body><h1>Thrown</h1><script>throw new Error('the page broke');</script></body></html>`,
    // A page that stamps its build in every surface a result reads — the text,
    // the markup, the title, the console and its errors — for a runner's
    // `transform` to normalise before any comparison.
    '/stamped': `<!doctype html><html lang="en"><head><title>Stamped — build 7f3a</title></head>
    <body><h1>Stamped</h1><p>build 7f3a</p>
    <script>console.log('build 7f3a'); console.error('build 7f3a failed');</script>
    </body></html>`,
    // A page asking for a resource on ANOTHER origin — the same server, named
    // by its other host — and saying whether the request left the site.
    '/external': `<!doctype html><html lang="en"><head><title>Fixture — External</title></head>
    <body><h1>External</h1><p id="external">pending</p>
    <script>
        const other = location.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
        fetch('http://' + other + ':' + location.port + '/robots.txt', { mode: 'no-cors' }).then(
            () => { document.getElementById('external').textContent = 'Cross-origin reached'; },
            () => { document.getElementById('external').textContent = 'Cross-origin blocked'; },
        );
    </script>
    </body></html>`,
};

/** A page rendered on the SERVER from what the declared backend answered. */
async function greetingPage() {
    const answer = await fetch(`${process.env.API_URL}/greeting`);
    const { message } = await answer.json();
    return `<!doctype html><html lang="en"><head><title>Fixture — Greeting</title></head>
    <body><h1>Greeting</h1><p>${message}</p></body></html>`;
}

const server = createServer(async (request, response) => {
    if (request.url === '/greeting') {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        response.end(await greetingPage());
        return;
    }
    if (request.url === '/tenant') {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        response.end(
            `<!doctype html><html lang="en"><head><title>Fixture — Tenant</title></head><body><h1>Tenant</h1><p>${request.headers['x-tenant'] ?? 'none'}</p></body></html>`,
        );
        return;
    }
    if (request.url === '/old') {
        response.writeHead(308, { location: '/' });
        response.end();
        return;
    }
    if (request.url === '/robots.txt') {
        response.writeHead(200, { 'content-type': 'text/plain' });
        response.end('User-Agent: *\nAllow: /\n\nSitemap: https://site.test/sitemap.xml\n');
        return;
    }
    const page = pages[request.url];
    if (!page) {
        response.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
        response.end(
            '<!doctype html><html><head><title>Not found</title></head><body>404</body></html>',
        );
        return;
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(page);
});

// It binds the port the OS hands it and announces it: the spec reads it off
// that line (`ready: /listening on port (\d+)/`) and never picks one.
server.listen(0, '127.0.0.1', () => {
    process.stdout.write(`listening on port ${server.address().port}\n`);
});

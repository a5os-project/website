"""Exercise the built site in a fresh browser.

    pnpm build
    SCREENSHOTS=/tmp/a5os-site agent-playwright tests/site.py

Serves dist/ on a random loopback port and blocks every other host. Set
SITE_URL=https://a5os.dev to check the published site instead. To split the
checks over several processes, set SHARD to 1/3, 2/3 and 3/3.
"""
import asyncio
import functools
import http.server
import os
import pathlib
import re
import sys
import threading

from playwright.async_api import async_playwright, expect

DIST = pathlib.Path(__file__).resolve().parent.parent / 'dist'
SHOTS = pathlib.Path(os.environ['SCREENSHOTS']).resolve() if os.environ.get('SCREENSHOTS') else None
# Test with the policy the server sends.
CSP = re.search(r'Content-Security-Policy "([^"]+)"', (DIST.parent / 'deploy/nginx.conf').read_text())[1]
SECTIONS = ['home', 'shortcuts', 'apps', 'agents', 'install']
SIZES = {'phone': (390, 844), 'tablet': (820, 1180), 'small': (1280, 720), 'laptop': (1440, 900), 'wide': (2560, 1440)}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        # Local layout checks use the fallback builds. The archive test supplies its own metadata.
        if self.path.startswith('/debian/dists/forky-') and self.path.endswith('/InRelease'):
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()

    def end_headers(self):
        self.send_header('Content-Security-Policy', CSP)
        super().end_headers()

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except ConnectionError:
            pass  # The browser canceled a download, for example on a theme change.


async def open_page(browser, base, width=1440, height=900, scheme='dark', path='/', **options):
    context = await browser.new_context(
        viewport={'width': width, 'height': height}, color_scheme=scheme,
        reduced_motion=options.pop('reduced_motion', 'reduce'), **options)
    problems = []

    async def route(request):
        if request.request.url.startswith(base):
            await request.continue_()
        else:
            problems.append(f'external request {request.request.url}')
            await request.abort()

    await context.route('**/*', route)
    page = await context.new_page()
    page.on('pageerror', lambda error: problems.append(str(error)))
    page.on('console', lambda m: problems.append(m.text) if m.type == 'error' else None)
    await page.goto(base + path)
    page.problems = problems
    return page


async def until(page, expression):
    # wait_for_function() relies on eval, which the published site's CSP blocks.
    async with asyncio.timeout(10):
        while not await page.evaluate(expression):
            await asyncio.sleep(0.05)


async def finish(page):
    assert not page.problems, page.problems
    await page.context.close()


async def current(page, section):
    await expect(page.locator('.bar [aria-current]')).to_have_attribute('data-workspace', section)


async def navigation(browser, base):
    page = await open_page(browser, base)
    await current(page, 'home')
    await expect(page.locator('.hero-note')).to_contain_text('ISO is in private testing')
    await expect(page.locator('#install')).to_contain_text('no public ISO yet')
    await expect(page.locator('#install a[href$=".iso"]')).to_have_count(0)
    await expect(page.get_by_role('link', name='signed updates')).to_have_attribute('href', 'https://apt.a5os.dev/')
    await expect(page.get_by_role('link', name='Preview guide')).to_have_attribute(
        'href', 'https://github.com/a5os-project/a5os/blob/main/installer/README.md#try-the-wizard-safely')
    await expect(page.get_by_role('link', name='Release checklist')).to_have_attribute(
        'href', 'https://github.com/a5os-project/a5os/blob/main/docs/first-release.md')
    await expect(page.locator('#install figcaption')).to_contain_text('Build 3.3')
    for key, section in [('3', 'apps'), ('5', 'install'), ('2', 'shortcuts'), ('4', 'agents'), ('1', 'home')]:
        await page.keyboard.press(key)
        await current(page, section)
    await page.keyboard.press('Control+3')
    await current(page, 'home')
    toggle = page.locator('[data-number-toggle]')
    await toggle.click()
    await expect(toggle).to_have_attribute('aria-pressed', 'false')
    await page.goto(base)  # The choice is saved. A reload would also restore the scroll position.
    await current(page, 'home')
    await page.keyboard.press('3')
    await page.wait_for_timeout(200)
    await current(page, 'home')
    await expect(page.locator('[data-number-hint]')).to_be_hidden()
    await page.locator('.bar [data-workspace=install]').click()
    await current(page, 'install')
    await page.set_viewport_size({'width': 1280, 'height': 720})
    await expect(page.locator('#install')).to_be_in_viewport(ratio=1)
    await page.set_viewport_size({'width': 390, 'height': 844})
    await expect(page.locator('#install')).to_be_in_viewport(ratio=1)
    await expect(page.locator('#install [data-screenshot]')).to_be_in_viewport(ratio=1)
    await page.keyboard.press('End')
    await expect(page.locator('#install section:last-child p').last).to_be_in_viewport(ratio=1)
    await expect(page.locator('#install')).to_be_in_viewport(ratio=1)
    await finish(page)


async def scrolling(browser, base):
    page = await open_page(browser, base, reduced_motion='no-preference')
    await page.mouse.move(650, 400)

    async def aligned(section):
        bottom = f"document.getElementById('{section}').getBoundingClientRect().bottom"
        await until(page, f"Math.abs({bottom} - innerHeight) <= 1")
        await current(page, section)

    async def swipe(*movements):
        # A busy computer delays real input, so give each movement an exact time.
        await page.evaluate("""movements => {
            let time = performance.now();
            for (const [pause, deltaY] of movements) {
                const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
                Object.defineProperty(event, 'timeStamp', { value: time += pause });
                document.body.dispatchEvent(event);
            }
        }""", movements)

    # One notch, a trackpad swipe with momentum, then a large reverse movement.
    await page.mouse.wheel(0, 100)
    await aligned('shortcuts')
    await swipe(*((16, delta) for delta in [8, 12, 16, 48, 80, 60, 35, 18, 9, 4]))
    await aligned('apps')
    # A pause in the fading end of a swipe doesn't start another one.
    await page.wait_for_timeout(600)
    await swipe((0, 40), (16, 90), (16, 60), (250, 50), (16, 30))
    await aligned('agents')
    await page.wait_for_timeout(1000)
    await aligned('agents')
    await page.keyboard.press('3')
    await aligned('apps')
    await page.mouse.wheel(0, -1800)
    await aligned('shortcuts')

    await page.emulate_media(reduced_motion='reduce')
    await page.keyboard.press('5')
    await aligned('install')
    await page.mouse.wheel(0, 120)
    await expect(page.locator('[data-number-toggle]')).to_be_in_viewport(ratio=1)
    await page.mouse.wheel(0, -120)
    await aligned('install')

    # Read a long workspace before switching to the next one.
    await page.set_viewport_size({'width': 390, 'height': 844})
    await page.keyboard.press('3')
    await aligned('apps')
    await page.mouse.move(180, 400)
    await page.mouse.wheel(0, 120)
    await until(page, "document.getElementById('apps').scrollTop > 0")
    await aligned('apps')
    await page.keyboard.press('End')
    await expect(page.locator('#apps .after')).to_be_in_viewport(ratio=1)
    await page.mouse.wheel(0, 100)
    await aligned('agents')
    await finish(page)


async def opening(browser, base):
    names = """[...new Set(document.getAnimations().filter(a => a.timeline === document.timeline
        && a.playState !== 'finished').map(a => a.animationName))]"""
    done = f"{names}.length === 0"
    plain = """['.bar > *', '#home', '.hero-art picture', '.hero-art img', '.hero-text > *', '.hero-hint'].every(selector =>
        [...document.querySelectorAll(selector)].every(e => {
            const { opacity, translate, scale, clipPath } = getComputedStyle(e);
            return opacity === '1' && ['none', '0px'].includes(translate) && ['none', '1'].includes(scale)
                && ['none', 'inset(0px)', 'inset(0px round 0px)'].includes(clipPath);
        }))"""
    # The start of the animation is long gone on a busy computer, so go back to it.
    rewind = """() => {
        for (const a of document.getAnimations())
            if (a.timeline === document.timeline) { a.pause(); a.currentTime = 0; }
        const home = document.getElementById('home');
        return [home.scrollHeight - home.clientHeight, document.documentElement.scrollWidth - innerWidth];
    }"""
    for width, height in SIZES.values():
        page = await open_page(browser, base, width, height, reduced_motion='no-preference')
        if not {'open', 'appear', 'enter', 'recede'} - set(await page.evaluate(names)):
            assert await page.evaluate(rewind) == [0, 0], 'the opening adds scrollbars'
            assert not await page.evaluate(plain)
            await page.evaluate('document.getAnimations().forEach(a => a.timeline === document.timeline && a.play())')
        else:
            assert width != 1440, await page.evaluate(names)
        await until(page, done)
        assert await page.evaluate(plain)
        await finish(page)

    # Scrolling doesn't have to wait for it.
    page = await open_page(browser, base, reduced_motion='no-preference')
    await page.keyboard.press('3')
    await current(page, 'apps')
    await until(page, done)
    assert await page.evaluate("getComputedStyle(document.getElementById('apps')).clipPath.startsWith('inset(0px')")
    await finish(page)

    # Without scripts and with a slow wallpaper everything still ends up in place.
    page = await open_page(browser, base, reduced_motion='no-preference', java_script_enabled=False)
    for part in ('h1', '.hero .button.primary'):
        await expect(page.locator(part)).to_be_in_viewport(ratio=1)
        await expect(page.locator('.hero-text > *').first).to_have_css('opacity', '1')
    await finish(page)
    context = await browser.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='no-preference')
    page = await context.new_page()

    async def slow(route):
        await asyncio.sleep(1)
        await route.continue_()

    await page.route('**/horizon-d*', slow)
    await page.goto(base, wait_until='domcontentloaded')
    image = page.locator('.hero-art img')
    await expect(image).to_have_css('opacity', '0')
    await expect(page.locator('h1')).to_have_css('opacity', '1')
    await expect(image).to_have_css('opacity', '1')
    await context.close()


async def motion(browser, base):
    page = await open_page(browser, base, reduced_motion='no-preference')
    await page.mouse.move(650, 400)
    below = "[...document.querySelectorAll('[data-below]')].map(e => e.id).join()"
    # A build step once merged the timelines into a shorthand that browsers ignore.
    linked = """[...document.querySelectorAll('.workspace, .bar li a, .explorer-panels, .agents-scene')]
        .every(e => e.getAnimations({ subtree: true }).some(a => a.timeline instanceof ViewTimeline))"""
    assert await page.evaluate(linked), 'an effect is not linked to scrolling'
    await until(page, f"{below} === 'shortcuts,apps,agents,install'")

    # Each workspace has to end up in its normal layout with everything visible.
    settled = """id => {
        const root = document.getElementById(id);
        if (Math.abs(root.getBoundingClientRect().bottom - innerHeight) > 1) return 'moving';
        if (document.documentElement.style.scrollSnapType) return 'gliding';
        if (document.getAnimations().some(a => a.timeline === document.timeline && a.playState !== 'finished'))
            return 'playing';
        if (!/^inset\\(0px( round 0px)?\\)$/.test(getComputedStyle(root).clipPath)) return 'clipped';
        for (const e of root.querySelectorAll('*:not(svg, svg *)')) {
            const { opacity, transform, translate, scale, clipPath } = getComputedStyle(e);
            const hidden = e.closest('.shortcut:not([data-active])');
            if (opacity !== '1' && !hidden) return `faded ${e.className || e.localName}`;
            if (transform !== 'none' || !['none', '0px'].includes(translate) || !['none', '1'].includes(scale))
                return `moved ${e.className || e.localName}`;
            if (!['none', 'inset(0px)'].includes(clipPath)) return `clipped ${e.localName}`;
        }
        return root.scrollHeight > root.clientHeight + 1 ? 'overflows' : '';
    }"""

    async def arrive(section):
        state = 'unknown'
        try:
            async with asyncio.timeout(8):
                while state := await page.evaluate(settled, section):
                    await asyncio.sleep(0.05)
        except TimeoutError:
            raise AssertionError(f'{section}: {state}') from None
        lines = await page.evaluate("""[...document.querySelectorAll('.bar li a')]
            .map(a => getComputedStyle(a, '::after').scale)""")
        assert [round(float(line.split()[0]), 1) for line in lines] == [s == section for s in SECTIONS], lines

    await arrive('home')
    for section in SECTIONS[1:]:
        await page.mouse.wheel(0, 120)
        await arrive(section)
    await until(page, f"{below} === ''")
    # Going back up shows a workspace as it was. Going down again replays the entrance.
    await page.mouse.wheel(0, -120)
    await arrive('agents')
    await until(page, f"{below} === 'install'")
    await page.keyboard.press('1')
    await arrive('home')
    await page.keyboard.press('5')
    await arrive('install')

    # Reduced motion and print never hide anything.
    visible = """[...document.querySelectorAll('.window-row *, .terminal *, .install *')]
        .filter(e => !e.closest('svg'))
        .every(e => getComputedStyle(e).opacity === '1' && getComputedStyle(e).transform === 'none'
            && getComputedStyle(e).clipPath === 'none')"""
    await page.keyboard.press('1')
    await arrive('home')
    await expect(page.locator('.window-row h3').first).to_have_css('opacity', '0')
    await page.emulate_media(media='print')
    assert await page.evaluate(visible), 'print hides something'
    await page.emulate_media(media='screen', reduced_motion='reduce')
    assert await page.evaluate(visible), 'reduced motion hides something'
    assert await page.evaluate('document.getAnimations().length') == 0, 'reduced motion still animates'
    await finish(page)


async def glides(browser, base):
    page = await open_page(browser, base, reduced_motion='no-preference')
    await page.mouse.move(650, 400)

    async def arrive(section):
        await until(page, f"""!document.documentElement.style.scrollSnapType
            && Math.abs(document.getElementById('{section}').getBoundingClientRect().bottom - innerHeight) <= 1""")
        await current(page, section)

    # The address and focus follow the links, and snapping is back afterwards.
    await page.keyboard.press('4')
    await arrive('agents')
    assert await page.evaluate("[location.hash, document.activeElement.id, document.documentElement.style.scrollSnapType]") \
        == ['#agents', 'agents', ''], 'address, focus or snapping is wrong after a glide'
    await page.keyboard.press('5')
    await arrive('install')

    # Turning around halfway returns. A second gesture on the way goes one further.
    await page.keyboard.press('1')
    await arrive('home')
    await page.mouse.wheel(0, 120)
    await until(page, 'scrollY > 250')
    await page.mouse.wheel(0, -120)
    await arrive('home')
    await page.wait_for_timeout(200)
    await page.mouse.wheel(0, 120)
    await page.wait_for_timeout(300)
    await page.mouse.wheel(0, 120)
    await arrive('apps')
    await page.keyboard.press('4')
    await page.wait_for_timeout(300)
    await page.set_viewport_size({'width': 1280, 'height': 720})
    await arrive('agents')
    await page.set_viewport_size({'width': 1440, 'height': 900})
    await page.keyboard.press('1')
    await arrive('home')

    # A glide gives way to the Back button and to turning on reduced motion.
    await page.keyboard.press('3')
    await arrive('apps')
    await page.keyboard.press('1')
    await until(page, 'scrollY < 1500')
    await page.evaluate('history.back()')
    await arrive('apps')
    await page.wait_for_timeout(1200)
    await arrive('apps')
    await page.mouse.wheel(0, -120)
    await until(page, 'scrollY < 1500')
    await page.emulate_media(reduced_motion='reduce')
    await page.keyboard.press('5')
    await page.wait_for_timeout(1200)
    await current(page, 'install')
    bottom = await page.locator('#install').evaluate('e => e.getBoundingClientRect().bottom - innerHeight')
    assert abs(bottom) <= 1, 'the glide pulled the page back'
    await finish(page)


async def theme(browser, base):
    page = await open_page(browser, base, scheme='light')
    background = 'getComputedStyle(document.body).backgroundColor'
    art = "document.querySelector('[data-wallpaper] img').currentSrc"
    mark = "[...new Set([...document.querySelectorAll('.bar-mark path')].map(p => getComputedStyle(p).fill))].join()"
    assert await page.evaluate(mark) == 'rgb(255, 255, 255)'
    assert await page.evaluate(background) == 'rgb(247, 247, 250)'
    assert 'horizon-day' in await page.evaluate(art)
    await page.locator('[data-theme-toggle]').click()
    await until(page, f"{art}.includes('horizon-dusk')")
    assert await page.evaluate(background) == 'rgb(23, 23, 31)'
    assert await page.evaluate(mark) == 'rgb(255, 255, 255)'
    await page.reload()
    assert 'horizon-dusk' in await page.evaluate(art)
    await page.locator('[data-theme-toggle]').click()
    await until(page, f"{art}.includes('horizon-day')")
    await finish(page)


async def shortcuts(browser, base):
    page = await open_page(browser, base, 1280, 720)
    await page.locator('.bar [data-workspace=shortcuts]').click()
    await current(page, 'shortcuts')
    await expect(page.get_by_role('tablist')).to_have_attribute('aria-orientation', 'vertical')
    tabs = page.get_by_role('tab')
    panel = page.get_by_role('tabpanel')
    await expect(panel).to_have_count(1)
    await tabs.first.focus()
    for index in range(1, await tabs.count()):
        await page.keyboard.press('ArrowDown')
        await expect(tabs.nth(index)).to_be_focused()
        await expect(tabs.nth(index)).to_have_attribute('aria-selected', 'true')
        await expect(panel).to_have_count(1)
        await expect(panel).to_have_id(await tabs.nth(index).get_attribute('aria-controls'))
        await until(page,
            "[...document.querySelectorAll('[role=tabpanel][data-active] img')]"
            '.every((image) => image.complete && image.naturalWidth)')
        assert await panel.locator('p').evaluate('p => p.getBoundingClientRect().bottom <= innerHeight')
    await page.keyboard.press('ArrowDown')
    await expect(tabs.first).to_be_focused()
    await tabs.nth(3).click()
    await expect(panel).to_have_id('panel-control-center')
    # Check the transition synchronously, before a slow test runner could miss it.
    switch = """() => {
        const old = document.querySelector('[data-active] img');
        document.querySelector('#tab-overview').click();
        const image = document.querySelector('[data-active] img');
        return [getComputedStyle(old).visibility, image.getAnimations().map(a => a.transitionProperty)];
    }"""
    assert await page.evaluate(switch) == ['hidden', []]
    await page.emulate_media(reduced_motion='no-preference')
    await tabs.nth(3).click()
    await panel.locator('img').evaluate('img => Promise.all(img.getAnimations().map(a => a.finished))')
    assert await page.evaluate(switch) == ['visible', ['opacity']]
    await expect(page.locator('#panel-control-center img')).to_be_hidden()
    await expect(panel.locator('img')).to_have_css('opacity', '1')
    await finish(page)


async def compact_shortcuts(browser, base):
    page = await open_page(browser, base, 390, 844, has_touch=True, is_mobile=True)
    await page.locator('.bar [data-workspace=shortcuts]').tap()
    strip = page.get_by_role('tablist')
    await expect(strip).to_have_attribute('aria-orientation', 'horizontal')
    tabs = page.get_by_role('tab')
    await tabs.nth(1).tap()
    await expect(tabs.nth(1).locator('kbd')).to_have_text(['Super', 'Alt', '↑'])
    await expect(tabs.nth(1)).to_be_in_viewport(ratio=1)
    await page.keyboard.press('ArrowRight')
    await expect(tabs.nth(2)).to_be_focused()
    await expect(tabs.nth(2)).to_be_in_viewport(ratio=1)
    await page.keyboard.press('Tab')
    preview = page.get_by_role('link', name='Enlarge Window switcher screenshot')
    await expect(preview).to_be_focused()
    await page.keyboard.press('Enter')
    dialog = page.get_by_role('dialog', name='Window switcher')
    await dialog.locator('img').evaluate('img => img.decode()')
    await page.keyboard.press('Escape')
    await expect(preview).to_be_focused()
    await page.set_viewport_size({'width': 1280, 'height': 720})
    await expect(strip).to_have_attribute('aria-orientation', 'vertical')
    await expect(tabs.nth(2)).to_have_attribute('aria-selected', 'true')
    await finish(page)


async def screenshots(browser, base):
    page = await open_page(browser, base, path='/#apps')
    links = page.locator('#apps [data-screenshot]')
    dialog = page.get_by_role('dialog')
    await expect(links).to_have_count(8)
    await links.first.focus()
    position = await page.evaluate('scrollY')
    await page.keyboard.press('Enter')
    await expect(dialog).to_have_accessible_name('Files')
    await expect(dialog.get_by_role('button', name='Close screenshot')).to_be_focused()
    await dialog.locator('img').evaluate('img => img.decode()')
    assert await dialog.locator('img').evaluate('img => img.width') > (await links.first.bounding_box())['width']
    await page.keyboard.press('5')
    await current(page, 'apps')
    await page.keyboard.press('Escape')
    await expect(dialog).to_be_hidden()
    await expect(links.first).to_be_focused()
    assert await page.evaluate('scrollY') == position
    await links.nth(1).click()
    await expect(dialog).to_have_accessible_name('Preview')
    await expect(dialog.locator('img')).to_have_attribute('alt', await links.nth(1).locator('img').get_attribute('alt'))
    await page.mouse.click(4, 4)
    await expect(dialog).to_be_hidden()

    await page.keyboard.press('5')
    await current(page, 'install')
    first_boot = page.get_by_role('link', name='Enlarge A5OS Welcome screenshot')
    await first_boot.focus()
    await page.keyboard.press('Enter')
    await expect(dialog).to_have_accessible_name('A5OS Welcome')
    await dialog.locator('img').evaluate('img => img.decode()')
    await page.keyboard.press('Escape')
    await expect(first_boot).to_be_focused()
    await finish(page)

    page = await open_page(browser, base, 390, 844, scheme='light', has_touch=True, is_mobile=True)
    await page.locator('#apps [data-screenshot]').first.tap()
    dialog = page.get_by_role('dialog')
    image = dialog.locator('img')
    await dialog.get_by_role('button', name='Actual size').tap()
    assert await image.evaluate('img => img.width === img.naturalWidth && img.width > innerWidth')
    await dialog.get_by_role('button', name='Fit').tap()
    assert await image.evaluate('img => img.width < innerWidth')
    await dialog.get_by_role('button', name='Close screenshot').tap()
    await expect(dialog).to_be_hidden()
    await finish(page)


async def copying(browser, base):
    page = await open_page(browser, base)
    # Record the text instead of touching a real clipboard.
    await page.evaluate("""Object.defineProperty(navigator, 'clipboard', { value: {
        writeText: async text => {
            if (!window.allowCopy) throw new DOMException('Denied', 'NotAllowedError');
            window.copied = text;
        }
    } })""")
    button = page.locator('[data-copy]')
    await button.click()
    await expect(button).to_have_text('Retry')
    await expect(page.get_by_role('status')).to_contain_text('Copy failed')
    assert await page.evaluate('getSelection().toString()') == await page.locator('.code code').text_content()
    await page.evaluate('window.allowCopy = true')
    await button.click()
    await expect(button).to_have_text('Copied')
    await expect(page.get_by_role('status')).to_be_empty()
    copied = await page.evaluate('window.copied')
    assert copied == 'dpkg-query -W a5os-desktop', copied
    await finish(page)


async def without_scripts(browser, base):
    page = await open_page(browser, base, java_script_enabled=False)
    await expect(page.get_by_role('tablist')).to_be_hidden()
    await expect(page.locator('.shortcut h3 .keys:visible')).to_have_count(7)
    await expect(page.locator('.shortcut a:visible')).to_have_count(7)
    await expect(page.locator('.shortcut p:visible')).to_have_count(7)
    await expect(page.locator('[data-theme-toggle]')).to_be_hidden()
    await expect(page.locator('[data-copy]').first).to_be_hidden()
    await expect(page.locator('#install')).to_contain_text('no public ISO yet')
    await expect(page.locator('#install [data-screenshot]')).to_have_attribute('href', re.compile(r'\.png$'))
    await page.locator('#apps [data-screenshot]').first.click()
    await expect(page.locator('img')).to_have_count(1)
    assert await page.locator('img').evaluate('img => img.naturalWidth > 0')
    await finish(page)


async def missing(browser, base):
    page = await open_page(browser, base, path='/404.html')
    await expect(page.get_by_role('heading', level=1)).to_be_visible()
    await page.keyboard.press('2')
    await page.get_by_role('link', name='Go to the home page').click()
    await current(page, 'home')
    await finish(page)


def archive_url(base):
    """The archive page is the home page of its own host once published."""
    return ('https://apt.a5os.dev', '/') if base == 'https://a5os.dev' else (base, '/apt/')


async def archive(browser, base):
    host, path = archive_url(base)
    local = host == base
    context = await browser.new_context(viewport={'width': 1280, 'height': 800})
    page = await context.new_page()
    problems = []
    page.on('pageerror', lambda error: problems.append(str(error)))
    if local:
        async def metadata(route):
            build, until = ('9.8.2', '2099') if 'testing' in route.request.url else ('7', '2001')
            await route.fulfill(body=f'X-A5OS-Version: 1.2.3+debian14.{build}\n'
                                     f'Valid-Until: Tue, 13 Jan {until} 19:44:21 GMT\n')
        await context.route('**/debian/dists/forky-*/InRelease', metadata)
    await page.goto(host + path)
    stable, testing = (page.locator(f'[data-suite=forky-{name}]') for name in ('stable', 'testing'))
    for channel in (stable, testing):
        suite = await channel.get_attribute('data-suite')
        await expect(channel.locator('[data-metadata]')).to_have_attribute('href', f'/debian/dists/{suite}/InRelease')
    await expect(page.locator('a[href="/debian/source/0.19.0-3/NOTICES.txt"]')).to_have_count(1)
    for build in ('3.1', '3.5', '3.5.1', '3.5.2', '3.6'):
        for file in ('NOTICES.txt', 'SHA256SUMS', 'SHA256SUMS.asc'):
            await expect(page.locator(f'a[href="/debian/source/0.19.0-{build}/{file}"]')).to_have_count(1)
    await expect(page.get_by_text('Updating from Build 3?')).to_be_visible()
    await expect(page.get_by_role('link', name='installer preview')).to_have_attribute('href', 'https://a5os.dev/#install')
    await expect(page.get_by_role('link', name='NVIDIA driver license')).to_have_attribute(
        'href', '/debian/source/0.19.0-3/nvidia/620.70.10-1/LICENSE.txt')
    await expect(page.locator('a[href="/source/0.18.0-2.7/README.txt"]')).to_have_count(1)
    await expect(page.get_by_role('link', name='historical source archive')).to_have_attribute(
        'href', 'https://downloads.a5os.dev/historical/index.html')
    if local:
        await expect(stable.locator('[data-build]')).to_have_text('1.2.3 Build 7')
        await expect(stable.locator('[data-validity]')).to_have_text('Expired Jan 13, 2001')
        await expect(testing.locator('[data-build]')).to_have_text('1.2.3 Build 9.8.2')
    await expect(testing.locator('[data-validity]')).to_contain_text('Valid until')
    await expect(page.get_by_role('link', name='a5os.dev', exact=True)).to_have_attribute('href', 'https://a5os.dev/')
    # Without metadata the page keeps the builds it was published with.
    await context.route('**/debian/dists/forky-*/InRelease', lambda route: route.abort())
    await page.reload()
    await expect(stable.locator('[data-build]')).to_have_text('0.19.0 Build 3.1')
    await expect(testing.locator('[data-build]')).to_have_text('0.19.0 Build 3.6')
    await expect(stable.locator('[data-validity]')).to_be_empty()
    assert not problems, problems
    await context.close()


async def archive_layout(browser, base, name, scheme):
    host, path = archive_url(base)
    width, height = SIZES[name]
    page = await open_page(browser, host, width, height, scheme, path)
    if SHOTS:
        await page.screenshot(path=SHOTS / f'archive-{name}-{scheme}.png', full_page=True)
    overflow = await page.evaluate('document.documentElement.scrollWidth - innerWidth')
    assert overflow <= 0, f'archive {name} scrolls sideways by {overflow}px'
    await finish(page)


async def wording(browser, base):
    for path in ('/', '/404.html', '/apt/'):
        page = await open_page(browser, base, path=path) if path != '/apt/' else \
            await open_page(browser, archive_url(base)[0], path=archive_url(base)[1])
        source = await page.content() + await page.evaluate(
            "Promise.all([...document.querySelectorAll('link[rel=stylesheet]')]"
            '.map((l) => fetch(l.href).then((r) => r.text()))).then((all) => all.join())')
        await expect(page.locator('a[href*="/releases"], a[href*="/blob/v0."], a[href*="downloads.a5os.dev"]:not([href="https://downloads.a5os.dev/historical/index.html"])')).to_have_count(0)
        assert 'ubuntu' not in source.lower(), f'{path} mentions Ubuntu'
        await page.context.close()


async def layout(browser, base, name, scheme):
    width, height = SIZES[name]
    page = await open_page(browser, base, width, height, scheme, has_touch=name in ('phone', 'tablet'),
                           is_mobile=name in ('phone', 'tablet'))
    for section in SECTIONS:
        workspace = page.locator(f'#{section}')
        await workspace.evaluate("el => el.scrollIntoView({behavior: 'instant'})")
        await page.wait_for_timeout(150)
        await current(page, section)
        top, bottom, bar, overflow = await workspace.evaluate("""el => {
            const { top, bottom } = el.getBoundingClientRect();
            const bar = document.querySelector('.bar').getBoundingClientRect().bottom;
            return [top, bottom, bar, el.scrollWidth - el.clientWidth];
        }""")
        assert abs(top - bar) <= 1 and abs(bottom - height) <= 1, (name, section, top, bottom)
        assert overflow <= 0, f'{name} {section} scrolls sideways by {overflow}px'
        if name in ('small', 'laptop', 'wide'):
            assert await workspace.evaluate('el => el.scrollHeight <= el.clientHeight + 1'), (name, section)
        await until(page,
            f"[...document.querySelectorAll('#{section} img')]"
            '.filter((i) => i.checkVisibility() && i.getBoundingClientRect().top < innerHeight'
            ' && i.getBoundingClientRect().bottom > 0).every((i) => i.complete && i.naturalWidth)')
        if SHOTS:
            await page.screenshot(path=SHOTS / f'{name}-{scheme}-{section}.png')
    if SHOTS:
        await page.screenshot(path=SHOTS / f'{name}-{scheme}-full.png', full_page=True)
    overflow = await page.evaluate('document.documentElement.scrollWidth - innerWidth')
    assert overflow <= 0, f'{name} scrolls sideways by {overflow}px'
    await finish(page)


async def narrow(browser, base):
    page = await open_page(browser, base, 320, 640)
    overflow = await page.evaluate('document.documentElement.scrollWidth - innerWidth')
    assert overflow <= 0, f'320px scrolls sideways by {overflow}px'
    await finish(page)


async def main():
    base = os.environ.get('SITE_URL', '').rstrip('/')
    assert base or (DIST / 'index.html').exists(), 'Run pnpm build first'
    if SHOTS:
        SHOTS.mkdir(parents=True, exist_ok=True)
    handler = functools.partial(Quiet, directory=DIST)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = base or f'http://127.0.0.1:{server.server_port}'
    checks = {
        'navigation': navigation, 'scrolling': scrolling, 'opening': opening,
        'motion': motion, 'glides': glides, 'theme': theme, 'shortcuts': shortcuts, 'screenshots': screenshots,
        'compact shortcuts': compact_shortcuts, 'copying': copying,
        'without scripts': without_scripts, 'missing page': missing, 'narrow': narrow,
        'archive': archive, 'wording': wording,
    }
    for name in SIZES:
        for scheme in ('light', 'dark'):
            checks[f'{name} {scheme}'] = functools.partial(layout, name=name, scheme=scheme)
    for name in ('phone', 'laptop'):
        for scheme in ('light', 'dark'):
            checks[f'archive {name} {scheme}'] = functools.partial(archive_layout, name=name, scheme=scheme)
    shard, shards = map(int, os.environ.get('SHARD', '1/1').split('/'))
    checks = dict(list(checks.items())[shard - 1::shards])
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(
            chromium_sandbox=True, executable_path=os.environ.get('A5OS_CHROMIUM'))
        slots = asyncio.Semaphore(5)

        async def run(check):
            async with slots:
                await asyncio.wait_for(check(browser, base), 40)

        results = await asyncio.gather(*(run(c) for c in checks.values()), return_exceptions=True)
        await browser.close()
    server.shutdown()
    failed = False
    for name, result in zip(checks, results):
        failed |= result is not None
        print(f"{'ok  ' if result is None else 'FAIL'} {name}", *([repr(result)[:300]] if result else []))
    sys.exit(failed)


asyncio.run(main())

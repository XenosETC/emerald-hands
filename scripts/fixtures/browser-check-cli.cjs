// Exercise a real child process and the owned HTTP server without launching a browser.
(async () => {
  const response = await fetch(`http://127.0.0.1:${process.env.ARCADE_BROWSER_TEST_PORT}/`);
  if (!response.ok || !(await response.text()).includes('Emerald Arcade')) process.exit(90);
  if (process.env.ARCADE_BROWSER_TEST_EXTERNAL_SERVER !== '1' || process.argv[2] !== 'test') process.exit(91);
  process.exit(process.argv.includes('--fail-fixture') ? 7 : 0);
})().catch(() => process.exit(92));

const LOST = 1;

const endTheScript = () => {
  process.stderr.write("browser.lost: the browser ended before the work was done, run the command again\n");
  process.exit(LOST);
};

export function watchForLoss(browser, onLost = endTheScript) {
  const close = browser.close.bind(browser);
  browser.once("disconnected", onLost);
  browser.close = (...reason) => {
    browser.off("disconnected", onLost);
    return close(...reason);
  };
  return browser;
}

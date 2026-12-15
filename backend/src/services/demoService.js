const demoState = {
  mode: 'down',
  requestCount: 0,
};

function executeFlakyCheck(failOverride) {
  demoState.requestCount += 1;

  let shouldFail;
  if (failOverride === 'true') {
    shouldFail = true;
  } else if (failOverride === 'false') {
    shouldFail = false;
  } else if (demoState.mode === 'down') {
    shouldFail = true;
  } else if (demoState.mode === 'up') {
    shouldFail = false;
  } else {
    shouldFail = demoState.requestCount % 3 !== 0;
  }

  return {
    shouldFail,
    data: { mode: demoState.mode, requestCount: demoState.requestCount },
  };
}

function getFlakyStatus() {
  return { ...demoState };
}

function setFlakyMode(mode) {
  demoState.mode = mode;
  return getFlakyStatus();
}

module.exports = {
  executeFlakyCheck,
  getFlakyStatus,
  setFlakyMode,
};

import Konva from '../src/index.ts';

// the first text measurement of a process loads the system fonts, which takes
// seconds with a cold font cache (as on CI): pay that once here, not in
// whichever test measures text first and under its timeout
before(function () {
  this.timeout(60000);
  new Konva.Text({ text: 'M' }).destroy();
});

afterEach(function () {
  if (this.currentTest?.state === 'failed') {
    return;
  }
  // destroy() removes the stage from Konva.stages, so iterate over a copy.
  Konva.stages.slice().forEach((stage) => stage.destroy());
  if (Konva.DD._dragElements.size) {
    throw new Error('Drag elements were not cleaned up');
  }
});

'use strict';

const { createApp } = require('./src/app');
const { PORT } = require('./src/config');

createApp().listen(PORT, () => console.log(`Urban Air Quality Assistant listening on :${PORT}`));

require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');

const generateRoutes = require('./routes/generate');
const uploadRoutes = require('./routes/upload');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/data/videos', express.static(path.join(__dirname, '..', 'data', 'videos')));

app.use('/api', generateRoutes);
app.use('/api', uploadRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Faceless Video Studio running at http://localhost:${PORT}`);
});

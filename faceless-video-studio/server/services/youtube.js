const fs = require('fs');
const { google } = require('googleapis');

function getOAuthClient() {
  const client = new google.auth.OAuth2(
    process.env.YOUTUBE_CLIENT_ID,
    process.env.YOUTUBE_CLIENT_SECRET,
    process.env.YOUTUBE_REDIRECT_URI
  );
  if (process.env.YOUTUBE_REFRESH_TOKEN) {
    client.setCredentials({ refresh_token: process.env.YOUTUBE_REFRESH_TOKEN });
  }
  return client;
}

/**
 * Generates the one-time consent URL. Visit it, approve, then exchange the
 * returned `code` for a refresh token via exchangeCode().
 */
function getAuthUrl() {
  const client = getOAuthClient();
  return client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: ['https://www.googleapis.com/auth/youtube.upload'],
  });
}

async function exchangeCode(code) {
  const client = getOAuthClient();
  const { tokens } = await client.getToken(code);
  return tokens; // save tokens.refresh_token into your .env as YOUTUBE_REFRESH_TOKEN
}

/**
 * Uploads a video as a YouTube Short. Title/description/tags are provided by the caller.
 * Returns the public video URL.
 */
async function uploadShort({ filePath, title, description, tags = [] }) {
  const auth = getOAuthClient();
  const youtube = google.youtube({ version: 'v3', auth });

  const res = await youtube.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: {
        title: title.slice(0, 100),
        // Including #Shorts in the description/title helps YouTube classify it correctly
        description: `${description}\n\n#Shorts`,
        tags,
        categoryId: '22',
      },
      status: {
        privacyStatus: 'public',
        selfDeclaredMadeForKids: false,
      },
    },
    media: {
      body: fs.createReadStream(filePath),
    },
  });

  const videoId = res.data.id;
  return `https://youtube.com/shorts/${videoId}`;
}

module.exports = { getAuthUrl, exchangeCode, uploadShort };

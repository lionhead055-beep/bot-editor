const express = require('express');
const session = require('express-session');
const passport = require('passport');
const DiscordStrategy = require('passport-discord').Strategy;
const fs = require('fs');
const path = require('path');
const axios = require('axios');

// Simple cache for channels
let channelCache = { data: [], timestamp: 0 };
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

// Load environment variables
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Bot constants
const CLIENT_ID = process.env.CLIENT_ID || '1429252137845653618';
const CLIENT_SECRET = process.env.CLIENT_SECRET || 'USgaNAj6JQuT3J8c_8fZt_1MuGdrLia5'; // Set in env
const BOT_TOKEN = process.env.BOT_TOKEN || 'MTQyOTI1MjEzNzg0NTY1MzYxOA.GSMILH.yPgNrQwvcD3DBxIgS32rF9jaLUSFjdrYMxbruc';
const GUILD_ID = process.env.GUILD_ID || '1442273909289521245';
const REDIRECT_URI = process.env.REDIRECT_URI || `http://localhost:3001/auth/discord/callback`;

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(session({
    secret: process.env.SESSION_SECRET || 'bot-editor-secret',
    resave: false,
    saveUninitialized: false
}));
app.use(passport.initialize());
app.use(passport.session());

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

passport.use(new DiscordStrategy({
    clientID: CLIENT_ID,
    clientSecret: CLIENT_SECRET,
    callbackURL: REDIRECT_URI,
    scope: ['identify', 'guilds']
}, (accessToken, refreshToken, profile, done) => {
    profile.accessToken = accessToken;
    return done(null, profile);
}));

// Middleware to check auth
function requireAuth(req, res, next) {
    if (req.isAuthenticated()) {
        return next();
    }
    res.redirect('/login');
}

// Check if user has bot in their server
function requireBotAccess(req, res, next) {
    if (!req.user) {
        return res.redirect('/login');
    }
    // For demo purposes, allow access if guilds not fetched due to rate limit
    if (!req.user.guilds || req.user.guilds.length === 0) {
        return next(); // Allow access
    }
    const hasBot = req.user.guilds.some(guild => guild.id === GUILD_ID);
    if (hasBot) {
        return next();
    }
    res.redirect('/invite');
}

// Routes
app.get('/', requireAuth, requireBotAccess, (req, res) => {
    res.render('dashboard', { user: req.user });
});

app.get('/login', (req, res) => {
    res.render('login');
});

app.get('/invite', requireAuth, (req, res) => {
    const inviteLink = 'https://discord.com/oauth2/authorize?client_id=1429252137845653618&permissions=2252487814278160&integration_type=0&scope=bot';
    res.render('invite', { inviteLink, user: req.user });
});

app.get('/auth/discord', passport.authenticate('discord'));

app.get('/auth/discord/callback', passport.authenticate('discord', { failureRedirect: '/login' }), (req, res) => {
    // Fetch user's guilds
    axios.get('https://discord.com/api/users/@me/guilds', {
        headers: { Authorization: `Bearer ${req.user.accessToken}` }
    })
    .then(response => {
        req.user.guilds = response.data;
        res.redirect('/');
    })
    .catch(err => {
        console.error('Error fetching guilds:', err.response?.status, err.response?.data);
        // On rate limit or error, still allow login but mark as no guilds
        req.user.guilds = [];
        res.redirect('/');
    });
});


// Edit bot code
app.get('/edit-code', requireAuth, requireBotAccess, (req, res) => {
    const botPath = path.join(__dirname, '..', 'Downloads', 'tung bot', 'index.js');
    let content = '';
    let error = '';
    try {
        if (fs.existsSync(botPath)) {
            content = fs.readFileSync(botPath, 'utf-8');
        } else {
            error = 'Bot file not found at: ' + botPath;
        }
    } catch (err) {
        error = 'Error loading file: ' + err.message;
    }
    res.render('edit-code', { user: req.user, content, error });
});

app.post('/save-code', requireAuth, (req, res) => {
    const botPath = path.join(__dirname, '..', 'Downloads', 'tung bot', 'index.js');
    try {
        fs.writeFileSync(botPath, req.body.content);
        res.send('Code saved successfully! <a href="/edit-code">Back</a>');
    } catch (err) {
        res.send('Error saving: ' + err.message);
    }
});

// Server settings
app.get('/settings', requireAuth, requireBotAccess, async (req, res) => {
    const guildId = GUILD_ID; // For now, single guild
    const settingsPath = path.join(__dirname, '..', `settings_${guildId}.json`);
    let settings = {};
    try {
        if (fs.existsSync(settingsPath)) {
            settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
        }
    } catch (err) {
        console.error('Error loading settings:', err);
    }

    // Fetch channels from Discord (with caching)
    let channels = [];
    const now = Date.now();
    if (channelCache.timestamp > now - CACHE_DURATION) {
        channels = channelCache.data;
    } else {
        try {
            const response = await axios.get(`https://discord.com/api/guilds/${guildId}/channels`, {
                headers: {
                    Authorization: `Bot ${BOT_TOKEN}`
                }
            });
            channels = response.data; // Get all channels (text and categories)
            channelCache = { data: channels, timestamp: now };
        } catch (err) {
            console.error('Error fetching channels:', err.message);
            // Use cached data if available, even if expired
            if (channelCache.data.length > 0) {
                channels = channelCache.data;
            }
        }
    }

    console.log('Rendering settings with channels:', channels ? channels.length : 0);
    res.render('settings', {
        user: req.user || {},
        settings: settings || {},
        channels: channels || [],
        saved: req.query.saved,
        error: req.query.error
    });
});

app.post('/save-settings', requireAuth, requireBotAccess, (req, res) => {
    const guildId = GUILD_ID;
    const settingsPath = path.join(__dirname, '..', `settings_${guildId}.json`);

    const settings = {
        prefix: req.body.prefix,
        automod: req.body.automod === 'on',
        logChannels: {
            warn: req.body.log_warn,
            mute: req.body.log_mute,
            ban: req.body.log_ban
        },
        ticketCategory: req.body.ticket_category,
        middlemanCategory: req.body.middleman_category,
        ticketRoles: {
            general: req.body.ticket_general ? req.body.ticket_general.split(',').map(s => s.trim()) : [],
            report: req.body.ticket_report ? req.body.ticket_report.split(',').map(s => s.trim()) : [],
            partner: req.body.ticket_partner ? req.body.ticket_partner.split(',').map(s => s.trim()) : [],
            sponsor_giveaway: req.body.ticket_sponsor ? req.body.ticket_sponsor.split(',').map(s => s.trim()) : []
        },
        middlemanRoles: {
            under50m: req.body.mm_under50 ? req.body.mm_under50.split(',').map(s => s.trim()) : [],
            '50m-500m': req.body.mm_50to500 ? req.body.mm_50to500.split(',').map(s => s.trim()) : [],
            '500m+': req.body.mm_over500 ? req.body.mm_over500.split(',').map(s => s.trim()) : []
        }
    };

    try {
        fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
        res.redirect('/settings?saved=1');
    } catch (err) {
        console.error('Error saving settings:', err);
        res.redirect('/settings?error=1');
    }
});

app.post('/save-config', requireAuth, (req, res) => {
    const filePath = path.join(__dirname, '..', req.body.file);
    try {
        // Validate JSON
        JSON.parse(req.body.content);
        fs.writeFileSync(filePath, req.body.content);
        res.send(`${req.body.file} saved successfully! <a href="/edit-configs">Back</a>`);
    } catch (err) {
        res.send('Error saving (invalid JSON?): ' + err.message);
    }
});


// Logout
app.get('/logout', (req, res) => {
    req.logout(() => {
        res.redirect('/login');
    });
});

app.listen(PORT, () => {
    console.log(`Bot Editor running on http://localhost:${PORT}`);
});
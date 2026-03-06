import fs from 'fs';

// Redirect all console output to a file
const logFile = fs.createWriteStream('./debug.log', { flags: 'w' });
const origLog = console.log;
const origErr = console.error;
console.log = (...args) => { logFile.write(args.join(' ') + '\n'); origLog(...args); };
console.error = (...args) => { logFile.write('ERROR: ' + args.join(' ') + '\n'); origErr(...args); };

process.on('uncaughtException', (err) => {
    fs.writeFileSync('./debug.log', 'UNCAUGHT: ' + err.stack + '\n', { flag: 'a' });
    process.exit(1);
});

process.on('unhandledRejection', (reason) => {
    fs.writeFileSync('./debug.log', 'UNHANDLED: ' + (reason?.stack || reason) + '\n', { flag: 'a' });
});

console.log('Starting app...');
import('./src/app.js').catch(err => {
    fs.writeFileSync('./debug.log', 'IMPORT ERROR: ' + err.stack + '\n', { flag: 'a' });
});

const path = require('path');
const projectRoot = path.resolve(__dirname, '..', '..');

function projectPath(filePath) {
  return path.relative(projectRoot, path.resolve(projectRoot, filePath)).replace(/\\/g, '/');
}

function isApiPath(relative) {
  return /^(?:src\/)?app\/api(?:\/|$)/.test(relative);
}

module.exports = { projectPath, isApiPath };

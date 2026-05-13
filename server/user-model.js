// We import the built-in 'fs' (File System) module to read files from the computer
const fs = require("fs");
// We import the built-in 'path' module to easily create file paths that work on any operating system
const path = require("path");

// We create a variable pointing to the exact location of our users.json file
const usersFilePath = path.join(__dirname, "users.json");

// We define a function to get a user by their username
function getUserByUsername(username) {
  // We read the entire users.json file as a raw text string
  const rawData = fs.readFileSync(usersFilePath);
  // We convert that raw text string into a usable JavaScript object
  const users = JSON.parse(rawData);
  // We look up the specific username in the object and return their data (or undefined if they don't exist)
  return users[username];
}

// We export the function so it can be used in our main server.js file
module.exports = { getUserByUsername };

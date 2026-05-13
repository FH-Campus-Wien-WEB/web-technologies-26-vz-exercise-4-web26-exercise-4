// Import the file system module to read and save data to files
const fs = require("fs");
// Import path module to create the correct folder path for our movies.json file
const path = require("path");

// Create the exact path to where movies.json is stored
const moviesFilePath = path.join(__dirname, "movies.json");

// Helper function to read all movie data from the JSON file
function readData() {
  // Read the file synchronously (pauses everything until reading is done)
  const rawData = fs.readFileSync(moviesFilePath);
  // Convert the raw text into a JavaScript object and return it
  return JSON.parse(rawData);
}

// Helper function to write our JavaScript object back into the JSON file
function writeData(data) {
  // Convert the JavaScript object back into a nicely formatted JSON string (2 spaces indent)
  const stringData = JSON.stringify(data, null, 2);
  // Write the string into the file, overwriting the old data
  fs.writeFileSync(moviesFilePath, stringData);
}

// Function to get all movies for a specific logged-in user
function getMovies(username) {
  // First, load all data from the file
  const data = readData();
  // Return the movies object for this specific user. If they have none, return an empty object {}
  return data[username] || {};
}

// Function to get one specific movie for a user using its imdbID
function getMovie(username, imdbID) {
  // Get all movies for the user
  const userMovies = getMovies(username);
  // Return the specific movie matching the ID
  return userMovies[imdbID];
}

// Function to save or update a movie in a user's collection
function setMovie(username, imdbID, movieData) {
  // Load the entire database of all users
  const data = readData();
  // If the user doesn't have a record yet, create an empty object for them
  if (!data[username]) {
    data[username] = {};
  }
  // Save the specific movie data under the user's specific imdbID key
  data[username][imdbID] = movieData;
  // Write the updated database back to the file to save it permanently
  writeData(data);
}

// Function to delete a movie from a user's collection
function deleteMovie(username, imdbID) {
  // Load the entire database
  const data = readData();
  // Check if the user exists and if they have this movie
  if (data[username] && data[username][imdbID]) {
    // Delete the movie from the JavaScript object
    delete data[username][imdbID];
    // Write the database back to the file to save the deletion
    writeData(data);
  }
}

// Export all the functions so server.js can use them
module.exports = { getMovies, getMovie, setMovie, deleteMovie };

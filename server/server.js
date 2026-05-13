// Load environment variables from the .env file into process.env so we can use hidden secrets
require("dotenv").config();

// Import the Express framework to build our web server
const express = require("express");
// Import the path module to handle folder paths securely
const path = require("path");
// Import express-session to handle user login sessions and cookies
const session = require("express-session");

// Import our custom user model to interact with user data
const userModel = require("./user-model");
// Import our custom movie model to interact with movie data
const movieModel = require("./movie-model");

// Create the actual Express application object
const app = express();

// Set up the session middleware. This intercepts every request to check for a cookie
app.use(
  session({
    // Use the secret string from .env to encrypt the session ID cookie
    secret: process.env.SESSION_SECRET,
    // Don't save the session back to the store if it wasn't modified
    resave: false,
    // Don't create a session for anonymous users until they actually log in
    saveUninitialized: false,
  }),
);

// Tell Express to automatically parse incoming JSON data (like form submissions)
app.use(express.json());
// Tell Express to serve all static files (HTML, CSS, JS) from the 'files' directory
app.use(express.static(path.join(__dirname, "files")));

// TASK 1.3: Middleware function to protect endpoints. It acts as a gatekeeper.
function requireLogin(req, res, next) {
  // Check if the request has a session AND if a user object exists in that session
  if (req.session && req.session.user) {
    // If logged in, call next() to allow the request to proceed to the endpoint
    next();
  } else {
    // If not logged in, reject the request and send a 401 Unauthorized status
    res.status(401).json({ error: "Unauthorized. Please log in." });
  }
}

// POST endpoint for user login
app.post("/login", (req, res) => {
  // Extract the username and password from the JSON body sent by the browser
  const { username, password } = req.body;
  // Look up the user in our database using the user model
  const user = userModel.getUserByUsername(username);

  console.log("--- DEBUG START ---");
  console.log("What you typed:", username, password);
  console.log("What the server found in users.json:", user);

  // Check if the user exists AND if the passwords match (simple text check for this exercise)
  if (user && user.password === password) {
    // If successful, save the user info (without password) into the session
    req.session.user = {
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
    };
    // Save the exact time of login into the session so we can display it later
    req.session.loginTime = new Date().toISOString();

    // Send a 200 OK status back with the session details
    res.status(200).json(req.session);
  } else {
    // If it fails, send a 401 Unauthorized status with an error message
    res.status(401).json({ error: "Invalid username or password" });
  }
});

// TASK 1.3: GET endpoint to log the user out
app.get("/logout", (req, res) => {
  // Call the built-in destroy function to erase the session from server memory
  req.session.destroy((err) => {
    // If an error happens while destroying, send a 500 Server Error
    if (err) return res.status(500).json({ error: "Could not log out" });
    // Otherwise, send a 200 OK status indicating successful logout
    res.status(200).json({ message: "Logged out successfully" });
  });
});

// GET endpoint to check if the user is currently logged in (used when page refreshes)
app.get("/session", (req, res) => {
  // If user is logged in, send the session data
  if (req.session && req.session.user) {
    res.json(req.session);
  } else {
    // If not, send a 401 error
    res.status(401).json({ error: "Not logged in" });
  }
});

// Protected GET endpoint to retrieve movies for the logged-in user
// Notice 'requireLogin' is passed as the second argument to protect the route
app.get("/movies", requireLogin, (req, res) => {
  // Get all movies from the database specifically for the logged-in user's username
  const userMovies = movieModel.getMovies(req.session.user.username);
  // Convert the object of movies into an array of movies
  let movieList = Object.values(userMovies);

  // Check if the browser requested a specific genre to filter by
  const selectedGenre = req.query.genre;
  // If a genre is selected and it's not "All"
  if (selectedGenre && selectedGenre !== "All") {
    // Filter the array: only keep movies where the Genres array includes the selected genre
    movieList = movieList.filter(
      (m) => m.Genres && m.Genres.includes(selectedGenre),
    );
  }
  // Send the final array of movies back to the browser
  res.json(movieList);
});

// Protected GET endpoint to get all unique genres the user currently has in their collection
app.get("/genres", requireLogin, (req, res) => {
  // Get all movies for the logged-in user
  const userMovies = movieModel.getMovies(req.session.user.username);
  const allMovies = Object.values(userMovies);
  // Use flatMap to extract all genres into one giant array, then put them in a Set to remove duplicates
  const genresSet = new Set(allMovies.flatMap((m) => m.Genres || []));
  // Convert the Set back to an array and sort it alphabetically
  const sortedGenres = Array.from(genresSet).sort();
  // Send the sorted genres back
  res.json(sortedGenres);
});

// Protected GET endpoint to search for new movies using the external OMDb API
app.get("/search", requireLogin, async (req, res) => {
  // Grab the search query string from the URL (e.g., ?q=Batman)
  const query = req.query.q;
  try {
    // Wait for the external fetch request to OMDb to complete using our hidden API key
    const response = await fetch(
      `https://www.omdbapi.com/?apikey=${process.env.OMDB_API_KEY}&s=${query}`,
    );
    // Wait for the OMDb server to parse the response into JSON
    const data = await response.json();
    // Send the 'Search' array back to our browser. If none found, send an empty array []
    res.json(data.Search || []);
  } catch (err) {
    // If the internet connection fails, send a 500 error
    res.status(500).json({ error: "Failed to fetch from OMDb API" });
  }
});

// TASK 2.3: Protected POST endpoint to fetch full movie details from OMDb and save it to our collection
app.post("/movies/:imdbID", requireLogin, async (req, res) => {
  // Extract the specific IMDB ID from the URL path
  const imdbID = req.params.imdbID;
  try {
    // Fetch detailed information for this specific movie from OMDb
    const response = await fetch(
      `https://www.omdbapi.com/?apikey=${process.env.OMDB_API_KEY}&i=${imdbID}`,
    );
    // Parse the response
    const data = await response.json();

    // Create a newly formatted object that matches our internal movie structure
    const movie = {
      imdbID: data.imdbID,
      Title: data.Title,
      Released: data.Released !== "N/A" ? data.Released : "Unknown",
      // Parse Runtime into an integer (e.g. "104 min" becomes 104)
      Runtime: parseInt(data.Runtime) || 0,
      // Split the comma-separated genre string into a proper array
      Genres: data.Genre ? data.Genre.split(",").map((g) => g.trim()) : [],
      Directors: data.Director
        ? data.Director.split(",").map((d) => d.trim())
        : [],
      Writers: data.Writer ? data.Writer.split(",").map((w) => w.trim()) : [],
      Actors: data.Actors ? data.Actors.split(",").map((a) => a.trim()) : [],
      Plot: data.Plot,
      Poster: data.Poster,
      // Parse scores into numbers
      Metascore: parseInt(data.Metascore) || 0,
      imdbRating: parseFloat(data.imdbRating) || 0,
    };

    // Save this new movie object into our local JSON file specifically under the user's username
    movieModel.setMovie(req.session.user.username, imdbID, movie);
    // Respond with 201 Created and send the movie back
    res.status(201).json(movie);
  } catch (err) {
    // Handle external fetch errors
    res.status(500).json({ error: "Failed to process and save movie" });
  }
});

// Protected GET endpoint to get details of a specific movie we already own
app.get("/movies/:imdbID", requireLogin, (req, res) => {
  // Look up the movie by ID for this user
  const movie = movieModel.getMovie(
    req.session.user.username,
    req.params.imdbID,
  );
  if (movie) {
    // If found, send it back
    res.json(movie);
  } else {
    // If not found, send 404 Not Found
    res.sendStatus(404);
  }
});

// Protected PUT endpoint to update a movie we already own (used by edit.html)
app.put("/movies/:imdbID", requireLogin, (req, res) => {
  const imdbID = req.params.imdbID;
  // Overwrite the existing movie with the new data from req.body
  movieModel.setMovie(req.session.user.username, imdbID, req.body);
  // Send 200 OK
  res.sendStatus(200);
});

// Protected DELETE endpoint to remove a movie
app.delete("/movies/:imdbID", requireLogin, (req, res) => {
  // Delete the movie from the model
  movieModel.deleteMovie(req.session.user.username, req.params.imdbID);
  // Send 200 OK
  res.sendStatus(200);
});

// Tell the Express server to start listening on the port defined in .env
app.listen(process.env.PORT || 3000, () => {
  // Print a message to the terminal so we know the server is running
  console.log(
    `Server listening on http://localhost:${process.env.PORT || 3000}`,
  );
});

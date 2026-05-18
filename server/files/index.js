// Variable to store the current user session data globally in the script
let currentSession = null;

// This function runs automatically as soon as the HTML is fully loaded
window.onload = async function () {
  // Attempt to see if the user is already logged in (e.g., page refresh)
  await checkSession();

  // TASK 1.1: Event listener for the Login Form submission
  // We attach an event listener to the form that triggers on 'submit'
  document
    .getElementById("loginForm")
    .addEventListener("submit", async (event) => {
      // Prevent the default browser behavior of refreshing the page on form submit
      event.preventDefault();
      // Grab the value typed into the username input field
      const username = document.getElementById("username").value;
      // Grab the value typed into the password input field
      const password = document.getElementById("password").value;

      try {
        // Use the Fetch API to send a POST request to our server's /login endpoint
        const response = await fetch("/login", {
          method: "POST", // Indicate we are sending data
          headers: { "Content-Type": "application/json" }, // Tell server we are sending JSON
          // Convert our JS object into a JSON text string to send over the network
          body: JSON.stringify({ username, password }),
        });

        // Check if the server responded with an error (like 401 Unauthorized)
        if (!response.ok) {
          // If it failed, throw an error to jump to the catch block
          throw new Error("Invalid credentials");
        }

        // If successful, parse the JSON response from the server into a JS object
        currentSession = await response.json();
        // Find the login dialog element and close it
        document.getElementById("loginDialog").close();
        // Reset the form fields to blank
        document.getElementById("loginForm").reset();

        // Update the UI (hide login button, show logout, render greeting)
        updateUI();
        // Fetch and display the movies and genres now that we are logged in
        loadMovies();
        loadGenres();
      } catch (err) {
        // If any error occurred, pop up an alert box to notify the user
        alert("Login failed: " + err.message);
      }
    });

  // Event listener to open the login dialog when the Login button is clicked
  document.getElementById("loginBtn").addEventListener("click", () => {
    document.getElementById("loginDialog").showModal();
  });

  // Event listener to open the search dialog when the Search button is clicked
  document.getElementById("openSearchBtn").addEventListener("click", () => {
    document.getElementById("searchDialog").showModal();
  });

  // Event listener for the Logout button
  document.getElementById("logoutBtn").addEventListener("click", async () => {
    // Send a GET request to destroy the session on the server
    await fetch("/logout");
    // Clear out the local session variable
    currentSession = null;
    // Update the UI to show logged-out state
    updateUI();
    // Clear the movie container and show the default welcome message
    document.getElementById("movies-container").innerHTML =
      "<p>Please log in to view and manage your collection.</p>";
    // Clear the genre navigation buttons
    document.getElementById("genre-nav").innerHTML = "";
  });

  // TASK 2.2: Event listener for the Search Form submission
  document
    .getElementById("searchForm")
    .addEventListener("submit", async (event) => {
      // Prevent page reload
      event.preventDefault();
      // Grab the movie title typed into the query input
      const query = document.getElementById("query").value;
      // Call our custom function to fetch results from the server
      searchMovies(query);
    });
};

// Function to check if a session cookie already exists on page load
async function checkSession() {
  try {
    // Ask the server for the current session state
    const res = await fetch("/session");
    if (res.ok) {
      // If 200 OK, the user is already logged in. Save session data.
      currentSession = await res.json();
      // Update the UI and load data
      updateUI();
      loadMovies();
      loadGenres();
    }
  } catch (e) {
    // Ignore errors, it just means no one is logged in
  }
}

// Function to toggle buttons and text based on login state
function updateUI() {
  if (currentSession) {
    // If logged in, hide Login, show Logout and Search buttons
    document.getElementById("loginBtn").style.display = "none";
    document.getElementById("logoutBtn").style.display = "inline-block";
    document.getElementById("openSearchBtn").style.display = "inline-block";
    // Call function to render the German greeting
    renderUserGreeting();
  } else {
    // If logged out, show Login, hide Logout and Search buttons
    document.getElementById("loginBtn").style.display = "inline-block";
    document.getElementById("logoutBtn").style.display = "none";
    document.getElementById("openSearchBtn").style.display = "none";
    // Clear the greeting text
    document.getElementById("userGreeting").innerHTML = "";
  }
}

// TASK 1.2: Render the user greeting in German
function renderUserGreeting() {
  // Make sure we actually have a session
  if (!currentSession || !currentSession.loginTime) return;

  // Create a new Date object from the ISO string sent by the server
  const date = new Date(currentSession.loginTime);

  // Define the formatting rules for the date (e.g., 19. April 2026)
  const dateOpts = { day: "numeric", month: "long", year: "numeric" };
  // Define the formatting rules for the time (e.g., 21:15)
  const timeOpts = { hour: "2-digit", minute: "2-digit" };

  // Convert the date part to a German localized string
  const dateStr = date.toLocaleDateString("de-DE", dateOpts);
  // Convert the time part to a German localized string
  const timeStr = date.toLocaleTimeString("de-DE", timeOpts);

  // Construct the exact sentence required by the exercise instructions
  const greeting = `Was geht ab ${currentSession.user.firstName} ${currentSession.user.lastName}, du hast dich am ${dateStr} um ${timeStr} angemeldet.`;

  // Inject the constructed string into the HTML element
  document.getElementById("userGreeting").textContent = greeting;
}

// Fetch all genres and build navigation buttons
async function loadGenres() {
  // Make sure we are logged in
  if (!currentSession) return;
  // Fetch the list of genres from the server
  const res = await fetch("/genres");
  const genres = await res.json();

  const nav = document.getElementById("genre-nav");
  // Clear any existing buttons
  nav.innerHTML = "";

  // Create the 'All Movies' button by default
  const allBtn = document.createElement("button");
  allBtn.textContent = "All Movies";
  // When clicked, load movies without any genre filter
  allBtn.onclick = () => loadMovies("All");
  nav.append(allBtn);

  // Loop through the array of genres received from the server
  genres.forEach((genre) => {
    // Create a new button for each genre
    const btn = document.createElement("button");
    btn.textContent = genre;
    // When clicked, load movies specifically for this genre
    btn.onclick = () => loadMovies(genre);
    nav.append(btn);
  });
}

// Fetch and render the movies, optionally filtered by a genre
async function loadMovies(genre = "All") {
  if (!currentSession) return;

  // Build the URL, pointing to our /movies endpoint
  const url = new URL("/movies", window.location.origin);
  // If a specific genre is selected, append ?genre=Value to the URL
  if (genre !== "All") {
    url.searchParams.set("genre", genre);
  }

  // Fetch the data from our constructed URL
  const res = await fetch(url);
  const movies = await res.json();

  // Get the main container element
  const container = document.getElementById("movies-container");
  // Clear out the previous movies
  container.innerHTML = "";

  // Loop through every movie object in the array
  movies.forEach((movie) => {
    // Create an HTML <article> element for the movie card
    const article = document.createElement("article");
    // Assign the unique ID
    article.id = movie.imdbID;

    // Inject the inner HTML structure for the movie card
    article.innerHTML = `
            <h2>${movie.Title}</h2>
            <img src="${movie.Poster}" alt="${movie.Title}" style="width:150px">
            <p><strong>Year:</strong> ${movie.Released}</p>
            <button onclick="location.href='edit.html?imdbID=${movie.imdbID}'">Edit</button>
            <button onclick="deleteMovie('${movie.imdbID}')">Delete</button>
        `;
    // Attach the completely built article to the main container
    container.append(article);
  });
}

// Function to delete a movie
async function deleteMovie(imdbID) {
  // Ask for user confirmation before deleting
  if (confirm("Are you sure you want to delete this movie?")) {
    // Send a DELETE request to the server endpoint
    await fetch(`/movies/${imdbID}`, { method: "DELETE" });
    // Reload movies and genres to reflect the deletion
    loadMovies();
    loadGenres();
  }
}

// TASK 2.2: Function to search OMDb and display results in the dialog
async function searchMovies(query) {
  const resultsContainer = document.getElementById("searchResults");
  // Show a loading text while waiting for network
  resultsContainer.innerHTML = "Searching...";

  try {
    // Fetch from our server's /search endpoint which passes the query to OMDb
    const res = await fetch(`/search?q=${encodeURIComponent(query)}`);
    const movies = await res.json();

    // Clear the loading text
    resultsContainer.innerHTML = "";

    // Check if the array is empty (meaning OMDb found nothing)
    if (!movies || movies.length === 0) {
      resultsContainer.innerHTML = "<p>No movies found.</p>";
      return;
    }

    // Loop through the search results
    movies.forEach((movie) => {
      // Create a wrapper div for each search result line
      const div = document.createElement("div");
      // Give it a class for styling
      div.className = "search-result-item";
      // Set an ID so we can easily find and remove it later
      div.id = `result-${movie.imdbID}`;

      // Populate the div with Title, Year, and an Add button
      div.innerHTML = `
                <span>${movie.Title} (${movie.Year})</span>
                <button onclick="addMovie('${movie.imdbID}')">Add</button>
            `;
      // Append the div to the results container inside the dialog
      resultsContainer.append(div);
    });
  } catch (e) {
    // If an error happens, show it to the user
    resultsContainer.innerHTML = "<p>Error searching movies.</p>";
  }
}

// Function triggered when the "Add" button is clicked in search results
async function addMovie(imdbID) {
  try {
    // Send a POST request to our server telling it to fetch full details and save it
    const res = await fetch(`/movies/${imdbID}`, { method: "POST" });
    if (res.ok) {
      // Find the specific result item in the dialog DOM and remove it completely
      const resultItem = document.getElementById(`result-${imdbID}`);
      if (resultItem) resultItem.remove();

      // Reload the main UI to show the newly added movie
      loadMovies();
      loadGenres();
    } else {
      alert("Failed to add movie.");
    }
  } catch (e) {
    alert("Error: " + e.message);
  }
}

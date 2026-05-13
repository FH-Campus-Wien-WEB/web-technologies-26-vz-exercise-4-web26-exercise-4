// Function runs when the page loads
window.onload = async function () {
  // Create a new URLSearchParams object to read the '?imdbID=xxx' from the address bar
  const urlParams = new URLSearchParams(window.location.search);
  // Extract the specific ID
  const imdbID = urlParams.get("imdbID");

  // If there is an ID in the URL, fetch the data
  if (imdbID) {
    try {
      // Use Fetch API to GET the specific movie from the protected endpoint
      const res = await fetch(`/movies/${imdbID}`);
      // If the server says 401, the user is not logged in
      if (res.status === 401) {
        alert("Please log in first.");
        // Redirect back to index page to log in
        location.href = "index.html";
        return;
      }

      // Parse the response
      const movie = await res.json();

      // Pre-fill the form inputs with the existing data
      document.getElementById("imdbID").value = movie.imdbID;
      document.getElementById("Title").value = movie.Title;
      document.getElementById("Runtime").value = movie.Runtime;
      document.getElementById("Plot").value = movie.Plot;

      // We save the entire original movie object globally so we don't lose the other fields (Genres, Poster, etc.) when saving
      window.originalMovieData = movie;
    } catch (e) {
      alert("Error loading movie");
    }
  }

  // Attach event listener to the form to handle saving
  document
    .getElementById("editForm")
    .addEventListener("submit", async (event) => {
      // Prevent page reload on submit
      event.preventDefault();

      // Grab the ID from the hidden field
      const id = document.getElementById("imdbID").value;

      // Create a copy of the original movie data so we preserve Genres, Actors, etc.
      const updatedMovie = { ...window.originalMovieData };

      // Overwrite only the specific fields we allowed the user to edit
      updatedMovie.Title = document.getElementById("Title").value;
      // Parse the runtime to ensure it remains a number, not a string
      updatedMovie.Runtime = parseInt(document.getElementById("Runtime").value);
      updatedMovie.Plot = document.getElementById("Plot").value;

      try {
        // Use Fetch API to send a PUT request to the server, updating the record
        const res = await fetch(`/movies/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          // Convert the completely updated movie object into a JSON string
          body: JSON.stringify(updatedMovie),
        });

        if (res.ok) {
          // If the server confirms success, redirect back to the overview page
          location.href = "index.html";
        } else {
          alert("Failed to save changes.");
        }
      } catch (e) {
        alert("Error saving: " + e.message);
      }
    });
};

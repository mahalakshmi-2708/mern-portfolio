const express = require("express");
const router = express.Router();
const axios = require("axios");

router.get("/:username", async (req, res) => {
  try {
    const response = await axios.get(
      `https://api.github.com/users/${req.params.username}/repos`
    );

    const projects = response.data.map(repo => ({
      title: repo.name,
      description: repo.description,
      link: repo.html_url,
    }));

    res.json(projects);
  } catch {
    res.status(500).json({ message: "GitHub fetch failed" });
  }
});

module.exports = router;
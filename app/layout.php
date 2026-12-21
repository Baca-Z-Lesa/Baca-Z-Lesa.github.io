<?php
// Hlavička a pätička stránok obchodu – rovnaký vzhľad ako index.html.

function page_head(string $title): void
{
    ?><!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title><?= h($title) ?> — Neural</title>
<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/css/style.css">
<link rel="stylesheet" href="assets/css/shop.css">
<link rel="stylesheet" href="assets/css/neural.css">
</head>
<body class="inner">
<header class="mast"><div class="shell">
<a class="wordmark" href="index.html"><img width="34" height="34" src="assets/img/logo.svg" alt="">Neural</a>
<nav id="links" aria-label="Main"><a href="index.html#features">Features</a><a href="explore.html">Community</a><a href="trends.html">Trends</a><a href="pro.html">Pro</a><a href="account.html">Account</a></nav>
<div class="account-links"><a href="app.html">My gallery <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12"/></svg></a><a class="small-dl" data-href="download" href="downloads/ProjectGallery-Setup-3.0.0.exe"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>Download</a></div>
<button class="navtoggle" aria-expanded="false" aria-controls="links" aria-label="Menu"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h18M3 16h18"/></svg></button>
</div></header>
<main class="wrap shop"><div class="route-head"><a href="index.html#pricing">← Plans</a><div class="orbit ice"><canvas aria-hidden="true"></canvas><button type="button" class="pause" aria-label="Pause animation">Ⅱ</button></div></div>
<?php
}

function page_foot(): void
{
    ?>
</main>
<footer class="shell bottom"><a class="wordmark" href="index.html"><img width="34" height="34" src="assets/img/logo.svg" alt="">Neural</a><div><a href="index.html#pricing">Plans</a><a href="index.html#faq">FAQ</a><a href="app.html">My gallery</a><a href="idea.html">Idea inbox</a><a href="account.html">Account</a><a data-href="mailto" href="#">Contact</a><a data-href="github" href="#">GitHub</a><a href="terms.html">Terms</a><a href="privacy.html">Privacy</a><a href="recover.php">Lost your key?</a></div><small>© <span data-year></span> <span data-site="author"></span></small></footer>
<script src="assets/js/config.js"></script>
<script src="assets/js/main.js"></script>
<script src="assets/js/universe.js"></script>
<script src="assets/js/neural.js"></script></body>
</html>
<?php
}

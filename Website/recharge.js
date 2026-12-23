const packages = [
  100, 500, 1000, 2500, 5000,
  10000, 25000, 50000, 100000
];

const container = document.getElementById("packages");

const formatPrice = value =>
  value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD"
  });

packages.forEach(coins => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "package";
  button.setAttribute("aria-pressed", "false");

  button.innerHTML = `
    <div class="coin">X</div>
    <div class="amount">${coins.toLocaleString("en-US")}</div>
    <div class="unit">LIVEXA Coins</div>
    <div class="price">${formatPrice(coins / 100)}</div>
  `;

  button.addEventListener("click", () => {
    document.querySelectorAll(".package").forEach(item => {
      item.classList.remove("selected");
      item.setAttribute("aria-pressed", "false");
    });

    button.classList.add("selected");
    button.setAttribute("aria-pressed", "true");

    document.getElementById("coinTotal").textContent =
      coins.toLocaleString("en-US");

    document.getElementById("priceTotal").textContent =
      formatPrice(coins / 100);
  });

  container.appendChild(button);
});

let cart = [];

// Ouvrir ou fermer le panier latéral (notamment utile pour l'affichage mobile)
function toggleCart() {
    const sidebar = document.getElementById('sidebar-cart');
    sidebar.classList.toggle('open');
}

// Ajouter un produit standard ou un menu combo au panier
function addToCart(name, price) {
    const existingItem = cart.find(item => item.name === name);
    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({ name: name, price: price, quantity: 1 });
    }
    updateCart();
    
    // Ouvre automatiquement le panier à chaque ajout pour retour visuel
    document.getElementById('sidebar-cart').classList.add('open');
}

// Limite le choix des cases à cocher (ingrédients sucrés) à la valeur maximale définie
function limitCheckbox(el, max) {
    const checkedBoxes = document.querySelectorAll('#sucre-custom-form input[type="checkbox"]:checked');
    if (checkedBoxes.length > max) {
        el.checked = false;
        alert(`Veuillez choisir exactement ${max} ingrédients.`);
    }
}

// Ajoute une crêpe salée personnalisée
function addCustomCrepeSalee() {
    const form = document.getElementById('crepe-salee-form');
    const base = form.elements['salee-base'].value;
    const fromage = form.elements['salee-fromage'].value;
    const garniture = form.elements['salee-garniture'].value;
    const sauce = form.elements['salee-sauce'].value;

    const name = `Crêpe Salée Perso [Base: ${base} | ${fromage} | ${garniture} | ${sauce}]`;
    addToCart(name, 3000);
}

// Ajoute une crêpe ou gaufre sucrée personnalisée
function addCustomSucre() {
    const form = document.getElementById('sucre-custom-form');
    const base = form.elements['sucre-base'].value;
    
    const selectedIngredients = [];
    const checkedBoxes = form.querySelectorAll('input[type="checkbox"]:checked');
    checkedBoxes.forEach(box => {
        selectedIngredients.push(box.value);
    });

    if (selectedIngredients.length !== 2) {
        alert("Veuillez sélectionner exactement 2 ingrédients pour valider votre composition !");
        return;
    }

    const name = `${base} [${selectedIngredients.join(' + ')}]`;
    addToCart(name, 2500);

    // Décoche les ingrédients pour la prochaine commande
    checkedBoxes.forEach(box => box.checked = false);
}

// Supprime un produit du panier
function removeItem(index) {
    cart.splice(index, 1);
    updateCart();
}

// Modifie la quantité d'un produit (+1 / -1)
function changeQuantity(index, amount) {
    cart[index].quantity += amount;
    if (cart[index].quantity <= 0) {
        cart.splice(index, 1);
    }
    updateCart();
}

// Met à jour dynamiquement l'affichage du panier
function updateCart() {
    const cartItemsContainer = document.getElementById('cart-items');
    const cartCount = document.getElementById('cart-count');
    const cartTotal = document.getElementById('cart-total');

    cartItemsContainer.innerHTML = '';

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<p class="empty-message">Votre panier est encore vide.</p>';
        cartCount.textContent = 0;
        cartTotal.textContent = '0 F';
        return;
    }

    let total = 0;
    let totalItems = 0;

    cart.forEach((item, index) => {
        total += item.price * item.quantity;
        totalItems += item.quantity;

        const itemElement = document.createElement('div');
        itemElement.classList.add('cart-item');
        itemElement.innerHTML = `
            <div class="item-details">
                <h4>${item.name}</h4>
                <p>${item.price} F</p>
            </div>
            <div class="item-actions">
                <button onclick="changeQuantity(${index}, -1)">-</button>
                <span>${item.quantity}</span>
                <button onclick="changeQuantity(${index}, 1)">+</button>
                <button class="delete-btn" onclick="removeItem(${index})"><i class="fa-solid fa-trash"></i></button>
            </div>
        `;
        cartItemsContainer.appendChild(itemElement);
    });

    cartCount.textContent = totalItems;
    cartTotal.textContent = `${total} F`;
}

// Sauvegarde dans la base de données SQLite via l'API, puis ouvre WhatsApp
async function sendOrder() {
    const nom = document.getElementById('cust-name').value.trim();
    const telephone = document.getElementById('cust-phone').value.trim();

    if (cart.length === 0) {
        alert("Votre panier est vide !");
        return;
    }
    if (!nom || !telephone) {
        alert("Veuillez renseigner votre nom complet et votre numéro de téléphone.");
        return;
    }

    // ✅ Désactiver le bouton pendant l'envoi
    const checkoutBtn = document.querySelector('.btn-checkout');
    const originalText = checkoutBtn.innerHTML;
    checkoutBtn.disabled = true;
    checkoutBtn.textContent = "Traitement...";

    // 1. Préparation de la chaîne de texte listant les articles commandés
    let listArticles = "";
    let total = 0;
    cart.forEach(item => {
        const subtotal = item.price * item.quantity;
        listArticles += `${item.quantity}x ${item.name} (${subtotal} F)\n`;
        total += subtotal;
    });

    try {
        // Envoi asynchrone des informations de la commande vers notre backend Node.js
        const response = await fetch('/api/commande', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                nom: nom,
                telephone: telephone,
                articles: listArticles,
                total: total
            })
        });

        const result = await response.json();

        if (response.ok) {
            // Si la sauvegarde réussit, on génère le lien de redirection WhatsApp
            const restaurantPhone = "22890285500"; // Numéro officiel du restaurant

            let message = `*COMMANDE PARADIS SUCRÉ & SALÉ*\n`;
            message += `_Commande n° : PSS-${result.id}_\n\n`;
            message += `*Client :* ${nom}\n`;
            message += `*Téléphone :* ${telephone}\n\n`;
            message += `*Détails de la commande :*\n${listArticles}`;
            message += `\n*TOTAL : ${total} F*`;

            const whatsappURL = `https://api.whatsapp.com/send?phone=${restaurantPhone}&text=${encodeURIComponent(message)}`;
            
            // Ouvre WhatsApp dans un nouvel onglet
            window.open(whatsappURL, '_blank');

            // Réinitialise le panier de commande
            cart = [];
            updateCart();
            document.getElementById('cust-name').value = '';
            document.getElementById('cust-phone').value = '';
            toggleCart(); // Referme la barre latérale
        } else {
            alert("Erreur : " + (result.error || "Impossible de valider la commande"));
        }
    } catch (err) {
        console.error("Erreur d'infrastructure :", err);
        alert("Impossible de joindre le serveur. Vérifiez votre connexion.");
    } finally {
        // ✅ Réactiver le bouton
        checkoutBtn.disabled = false;
        checkoutBtn.innerHTML = originalText;
    }
}
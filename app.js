// js/app.js
class NeoCyberApp {
    constructor() {
        this.currentUser = null;
        this.services = [];
        this.init();
    }

    async init() {
        await this.checkAuth();
        this.loadServices();
        this.attachEventListeners();
        this.initMap();
        this.initSlider();
        this.checkUserSession();
    }

    async checkAuth() {
        try {
            const response = await fetch('php/api/auth.php');
            const data = await response.json();
            if (data.isLoggedIn) {
                this.currentUser = data.user;
                this.updateAuthUI();
                await this.loadUserReservations();
            }
        } catch (error) {
            console.error('Erreur auth:', error);
        }
    }

    async loadServices() {
        try {
            const response = await fetch('php/api/services.php');
            const data = await response.json();
            if (data.success) {
                this.services = data.services;
                this.populateServicesSelect();
            }
        } catch (error) {
            console.error('Erreur chargement services:', error);
        }
    }

    populateServicesSelect() {
        const select = document.getElementById('bookingService');
        if (select) {
            select.innerHTML = '<option value="">Choisissez un service</option>' +
                this.services.map(service => 
                    `<option value="${service.id}" data-price="${service.price_per_hour || service.price_per_unit}">
                        ${service.name} - ${service.price_per_hour || service.price_per_unit}€
                    </option>`
                ).join('');
        }
    }

    async login(username, password) {
        try {
            const response = await fetch('php/api/auth.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'login', username, password })
            });
            const data = await response.json();
            if (data.success) {
                this.currentUser = data.user;
                this.updateAuthUI();
                this.showNotification('Connexion réussie !', 'success');
                await this.loadUserReservations();
                return true;
            } else {
                this.showNotification(data.message, 'error');
                return false;
            }
        } catch (error) {
            this.showNotification('Erreur de connexion', 'error');
            return false;
        }
    }

    async register(userData) {
        try {
            const response = await fetch('php/api/auth.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'register', ...userData })
            });
            const data = await response.json();
            if (data.success) {
                this.showNotification('Inscription réussie !', 'success');
                return true;
            } else {
                this.showNotification(data.message, 'error');
                return false;
            }
        } catch (error) {
            this.showNotification('Erreur d\'inscription', 'error');
            return false;
        }
    }

    async createReservation(reservationData) {
        try {
            const response = await fetch('php/api/reservations.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(reservationData)
            });
            const data = await response.json();
            if (data.success) {
                this.showNotification('Réservation confirmée ! Un email de confirmation vous a été envoyé.', 'success');
                this.closeModal('bookingModal');
                await this.loadUserReservations();
                
                // Simulation paiement Stripe/PayPal
                this.simulatePayment(reservationData.total_price);
                return true;
            } else {
                this.showNotification(data.message, 'error');
                return false;
            }
        } catch (error) {
            this.showNotification('Erreur lors de la réservation', 'error');
            return false;
        }
    }

    simulatePayment(amount) {
        // Intégration simulation paiement
        const paymentModal = document.createElement('div');
        paymentModal.className = 'modal';
        paymentModal.innerHTML = `
            <div class="modal-content">
                <h3>Paiement sécurisé</h3>
                <p>Montant: ${amount}€</p>
                <div class="payment-methods">
                    <button class="payment-method" data-method="card">
                        <i class="fab fa-cc-visa"></i> Carte bancaire
                    </button>
                    <button class="payment-method" data-method="paypal">
                        <i class="fab fa-paypal"></i> PayPal
                    </button>
                </div>
                <button class="btn-outline close-payment">Annuler</button>
            </div>
        `;
        document.body.appendChild(paymentModal);
        paymentModal.style.display = 'flex';

        paymentModal.querySelectorAll('.payment-method').forEach(btn => {
            btn.onclick = () => {
                this.showNotification('Paiement simulé accepté !', 'success');
                paymentModal.remove();
            };
        });
        paymentModal.querySelector('.close-payment').onclick = () => paymentModal.remove();
    }

    async loadUserReservations() {
        if (!this.currentUser) return;
        
        try {
            const response = await fetch('php/api/reservations.php');
            const data = await response.json();
            if (data.success && data.reservations) {
                this.displayUserReservations(data.reservations);
            }
        } catch (error) {
            console.error('Erreur chargement réservations:', error);
        }
    }

    displayUserReservations(reservations) {
        const container = document.getElementById('userReservations');
        if (!container) return;

        if (reservations.length === 0) {
            container.innerHTML = '<p>Aucune réservation pour le moment</p>';
            return;
        }

        container.innerHTML = reservations.map(res => `
            <div class="reservation-card">
                <div class="reservation-header">
                    <strong>${res.service_name}</strong>
                    <span class="status ${res.status}">${res.status}</span>
                </div>
                <div class="reservation-details">
                    <p><i class="fas fa-calendar"></i> ${res.reservation_date}</p>
                    <p><i class="fas fa-clock"></i> ${res.start_time} - ${res.end_time}</p>
                    <p><i class="fas fa-euro-sign"></i> ${res.total_price}€</p>
                </div>
                ${res.status === 'confirmed' ? 
                    `<button onclick="app.cancelReservation(${res.id})" class="btn-outline btn-small">Annuler</button>` : ''}
            </div>
        `).join('');
    }

    async cancelReservation(id) {
        if (confirm('Annuler cette réservation ?')) {
            try {
                const response = await fetch(`php/api/reservations.php?id=${id}`, { method: 'DELETE' });
                const data = await response.json();
                if (data.success) {
                    this.showNotification('Réservation annulée', 'success');
                    await this.loadUserReservations();
                }
            } catch (error) {
                this.showNotification('Erreur lors de l\'annulation', 'error');
            }
        }
    }

    updateAuthUI() {
        const authSection = document.getElementById('authSection');
        if (this.currentUser) {
            authSection.innerHTML = `
                <div class="user-menu">
                    <span class="user-name"><i class="fas fa-user"></i> ${this.currentUser.username}</span>
                    <button class="btn-outline" id="dashboardBtn">Mon compte</button>
                    <button class="btn-outline" id="logoutBtn">Déconnexion</button>
                </div>
            `;
            document.getElementById('dashboardBtn')?.addEventListener('click', () => this.showDashboard());
            document.getElementById('logoutBtn')?.addEventListener('click', () => this.logout());
        } else {
            authSection.innerHTML = `
                <button class="btn-outline" id="loginBtn">Connexion</button>
                <button class="btn-primary" id="signupBtn">Inscription</button>
            `;
            document.getElementById('loginBtn')?.addEventListener('click', () => this.showAuthModal('login'));
            document.getElementById('signupBtn')?.addEventListener('click', () => this.showAuthModal('signup'));
        }
    }

    showAuthModal(mode) {
        const modal = document.getElementById('authModal');
        const title = document.getElementById('modalTitle');
        const signupFields = document.getElementById('signupFields');
        
        title.textContent = mode === 'login' ? 'Connexion' : 'Inscription';
        signupFields.style.display = mode === 'signup' ? 'block' : 'none';
        modal.style.display = 'flex';
        
        const form = document.getElementById('authForm');
        form.onsubmit = async (e) => {
            e.preventDefault();
            const username = document.getElementById('authUsername').value;
            const password = document.getElementById('authPassword').value;
            
            if (mode === 'login') {
                await this.login(username, password);
                if (this.currentUser) modal.style.display = 'none';
            } else {
                const email = document.getElementById('authEmail').value;
                const fullname = document.getElementById('authFullname').value;
                const success = await this.register({ username, password, email, full_name: fullname });
                if (success) modal.style.display = 'none';
            }
        };
    }

    showDashboard() {
        const dashboard = document.getElementById('userDashboard');
        dashboard.style.display = 'block';
        document.getElementById('closeDashboard').onclick = () => dashboard.style.display = 'none';
    }

    async logout() {
        await fetch('php/api/auth.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'logout' })
        });
        this.currentUser = null;
        this.updateAuthUI();
        this.showNotification('Déconnexion réussie', 'success');
        location.reload();
    }

    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i> ${message}`;
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 5000);
    }

    closeModal(modalId) {
        document.getElementById(modalId).style.display = 'none';
    }

    initMap() {
        const map = L.map('map').setView([48.8566, 2.3522], 14);
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '© OpenStreetMap'
        }).addTo(map);
        L.marker([48.8566, 2.3522]).addTo(map)
            .bindPopup('<b>NeoCyber Café</b><br>15 Rue de la Cybertech, Paris')
            .openPopup();
    }

    initSlider() {
        let currentSlide = 0;
        const slides = document.querySelectorAll('.slide');
        setInterval(() => {
            currentSlide = (currentSlide + 1) % slides.length;
            document.querySelector('.slider').style.transform = `translateX(-${currentSlide * 
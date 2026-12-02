(function (window) {
  "use strict";

  var SESSION_KEY = "mercado-supabase-auth-user";
  var SESSION_VALUE = "authenticated";
  var supabase = null;
  var configurationError = "";
  var ready = fetch("/api/supabase-config", { cache: "no-store" })
    .then(function (response) {
      return response.json().then(function (config) {
        if (!response.ok) throw new Error(config.error || "No se pudo cargar la configuración de Supabase.");
        return config;
      });
    })
    .then(function (config) {
      if (!window.supabase || !window.supabase.createClient) {
        throw new Error("No se pudo cargar la biblioteca de Supabase.");
      }
      if (!config.url || !config.key) {
        throw new Error("La configuración de Supabase está incompleta.");
      }
      supabase = window.supabase.createClient(config.url, config.key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });
    })
    .catch(function (error) {
      configurationError = error.message || "No se pudo configurar Supabase.";
      console.error("No se pudo configurar Supabase:", error);
      throw error;
    });

  var auth = {
    ready: ready,
    getConfigurationError: function () {
      return configurationError;
    },
    isAuthenticated: function () {
      try {
        return window.sessionStorage.getItem(SESSION_KEY) === SESSION_VALUE;
      } catch (error) {
        console.error("No se pudo consultar la sesión:", error);
        return false;
      }
    },
    login: function (username, password) {
      if (username.indexOf("@") === -1) return Promise.resolve(false);
      return ready.then(function () {
        return supabase.auth.signInWithPassword({
          email: username,
          password: password
        }).then(function (result) {
          if (result.error) throw result.error;
          window.sessionStorage.setItem(SESSION_KEY, SESSION_VALUE);
          return true;
        });
      });
    },
    logout: function () {
      window.sessionStorage.removeItem(SESSION_KEY);
      var signOut = supabase ? supabase.auth.signOut() : Promise.resolve();
      return signOut.then(function (result) {
        if (result && result.error) throw result.error;
      }).catch(function (error) {
        console.error("No se pudo cerrar completamente la sesión de Supabase:", error);
      }).then(function () {
        window.location.replace("login.html");
      });
    },
    getAccountInfo: function () {
      return ready.then(function () {
        return supabase.auth.getUser().then(function (result) {
          var user = result.data && result.data.user;
          if (!user) return {
            name: "Administrador",
            email: "admin@restaurante.local",
            businessName: "Mi Restaurante"
          };
          var name = user.user_metadata && user.user_metadata.full_name
            ? user.user_metadata.full_name
            : "Administrador";
          var businessName = user.user_metadata && user.user_metadata.business_name
            ? user.user_metadata.business_name
            : "Mi Restaurante";
          return { name: name, email: user.email || "Usuario autorizado", businessName: businessName };
        }).catch(function (error) {
          console.error("No se pudo cargar la información de la cuenta:", error);
          return { name: "Administrador", email: "admin@restaurante.local", businessName: "Mi Restaurante" };
        });
      });
    },
    getSupabaseClient: function () {
      if (!supabase) throw new Error(configurationError || "Supabase aún no está listo. Recarga la página e inténtalo de nuevo.");
      return supabase;
    },
    getCurrentUser: function () {
      return ready.then(function () {
        return supabase.auth.getUser().then(function (result) {
          if (result.error) throw result.error;
          if (!result.data || !result.data.user) {
            window.sessionStorage.removeItem(SESSION_KEY);
            window.location.replace("login.html");
            throw new Error("La sesión expiró. Inicia sesión nuevamente.");
          }
          return result.data.user;
        });
      });
    },
    requestPasswordReset: function (email) {
      return ready.then(function () {
        return supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + window.location.pathname
        });
      });
    },
    updatePassword: function (password) {
      return ready.then(function () {
        return supabase.auth.updateUser({ password: password });
      });
    },
    isPasswordRecovery: function () {
      var search = new URLSearchParams(window.location.search);
      if (search.has("code")) return true;
      if (!window.location.hash) return false;
      var hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      return hash.get("type") === "recovery";
    }
  };

  window.MercadoAuth = auth;

  var script = document.currentScript;
  if (script && script.dataset.guard === "protected" && !auth.isAuthenticated()) {
    window.location.replace("login.html");
  }
})(window);

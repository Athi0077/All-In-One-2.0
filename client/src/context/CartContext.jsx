import { createContext, useState, useEffect, useContext, useRef } from 'react';
import { AuthContext } from './AuthContext';
import api from '../services/api';

export const CartContext = createContext();

const mergeCartItems = (localItems, serverItems) => {
  const merged = [...serverItems];
  for (const localItem of localItems) {
    const existingIdx = merged.findIndex(
      (x) =>
        x.product === localItem.product &&
        (x.size ?? null) === (localItem.size ?? null) &&
        (x.color ?? null) === (localItem.color ?? null) &&
        (x.imageIndex ?? 0) === (localItem.imageIndex ?? 0)
    );
    if (existingIdx !== -1) {
      merged[existingIdx] = {
        ...merged[existingIdx],
        qty: Math.max(merged[existingIdx].qty, localItem.qty),
      };
    } else {
      merged.push(localItem);
    }
  }
  return merged;
};

export const CartProvider = ({ children }) => {
  const { user } = useContext(AuthContext);
  const [cartItems, setCartItems] = useState(() => {
    const localData = localStorage.getItem('cartItems');
    return localData ? JSON.parse(localData) : [];
  });
  const [savedForLater, setSavedForLater] = useState(() => {
    const saved = localStorage.getItem('savedForLater');
    return saved ? JSON.parse(saved) : [];
  });
  const [shippingConfig, setShippingConfig] = useState({
    defaultShippingCharge: 0,
    freeShippingThreshold: 0,
  });
  const isHydratingRef = useRef(false);

  // Fetch public shipping settings
  useEffect(() => {
    const fetchShippingConfig = async () => {
      try {
        const { data } = await api.get('/orders/shipping-config');
        if (data) {
          setShippingConfig({
            defaultShippingCharge: data.defaultShippingCharge ?? 0,
            freeShippingThreshold: data.freeShippingThreshold ?? 0,
          });
        }
      } catch (err) {
        console.error('Failed to load shipping config:', err);
      }
    };
    fetchShippingConfig();
  }, []);

  // Hydrate & merge cart from DB when user logs in
  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const hydrateCart = async () => {
      isHydratingRef.current = true;
      try {
        const { data: serverCart } = await api.get('/users/cart');
        if (!cancelled && Array.isArray(serverCart)) {
          setCartItems((prevLocal) => {
            const merged = mergeCartItems(prevLocal, serverCart);
            if (merged.length !== serverCart.length || prevLocal.length > 0) {
              api.put('/users/cart', { items: merged }).catch(() => {});
            }
            return merged;
          });
        }
      } catch (err) {
        console.error('Failed to hydrate cart from server:', err);
      } finally {
        isHydratingRef.current = false;
      }
    };

    hydrateCart();
    return () => {
      cancelled = true;
    };
  }, [user?._id]);

  // Persist to localStorage & sync to DB when logged in
  useEffect(() => {
    localStorage.setItem('cartItems', JSON.stringify(cartItems));
    if (user && !isHydratingRef.current) {
      api.put('/users/cart', { items: cartItems }).catch((err) => {
        console.error('Failed to sync cart to server:', err);
      });
    }
  }, [cartItems, user]);

  useEffect(() => {
    localStorage.setItem('savedForLater', JSON.stringify(savedForLater));
  }, [savedForLater]);

  const addToCart = (product, qty = 1, size = null, color = null, imageIndex = 0) => {
    setCartItems((prevItems) => {
      const existItem = prevItems.find(
        (x) =>
          x.product === product._id &&
          x.size === size &&
          x.color === color &&
          x.imageIndex === imageIndex
      );
      if (existItem) {
        return prevItems.map((x) =>
          x.product === existItem.product &&
          x.size === existItem.size &&
          x.color === existItem.color &&
          x.imageIndex === existItem.imageIndex
            ? { ...existItem, qty: existItem.qty + qty }
            : x
        );
      } else {
        return [
          ...prevItems,
          {
            product: product._id,
            name: product.name,
            image: product.images[imageIndex] || product.images[0],
            imageIndex,
            price: product.price,
            discountPrice: product.discountPrice > 0 ? product.discountPrice : null,
            shippingCharge: product.shippingCharge || 0,
            stock: product.stock,
            size,
            color,
            qty,
          },
        ];
      }
    });
  };

  const updateQty = (id, size, color, imageIndex, qty) => {
    setCartItems((prevItems) =>
      prevItems.map((item) =>
        item.product === id &&
        item.size === size &&
        item.color === color &&
        item.imageIndex === imageIndex
          ? { ...item, qty }
          : item
      )
    );
  };

  const removeFromCart = (id, size, color, imageIndex) => {
    setCartItems((prevItems) =>
      prevItems.filter(
        (item) =>
          !(
            item.product === id &&
            item.size === size &&
            item.color === color &&
            item.imageIndex === imageIndex
          )
      )
    );
  };

  const clearCart = () => {
    setCartItems([]);
  };

  const saveForLater = (item) => {
    removeFromCart(item.product, item.size, item.color, item.imageIndex);
    setSavedForLater((prev) => {
      const exists = prev.some(
        (x) =>
          x.product === item.product &&
          x.size === item.size &&
          x.color === item.color &&
          x.imageIndex === item.imageIndex
      );
      return exists ? prev : [...prev, item];
    });
  };

  const moveToCart = (item) => {
    setSavedForLater((prev) =>
      prev.filter(
        (x) =>
          !(
            x.product === item.product &&
            x.size === item.size &&
            x.color === item.color &&
            x.imageIndex === item.imageIndex
          )
      )
    );
    setCartItems((prev) => [...prev, item]);
  };

  const removeFromSaved = (item) => {
    setSavedForLater((prev) =>
      prev.filter(
        (x) =>
          !(
            x.product === item.product &&
            x.size === item.size &&
            x.color === item.color &&
            x.imageIndex === item.imageIndex
          )
      )
    );
  };

  const cartTotal = cartItems.reduce(
    (acc, item) => acc + item.qty * (item.discountPrice || item.price),
    0
  );
  const cartCount = cartItems.reduce((acc, item) => acc + item.qty, 0);
  const itemShipping = cartItems.reduce(
    (acc, item) => acc + (item.shippingCharge || 0) * item.qty,
    0
  );
  const cartShipping =
    cartItems.length === 0
      ? 0
      : shippingConfig.freeShippingThreshold > 0 &&
          cartTotal >= shippingConfig.freeShippingThreshold
        ? 0
        : itemShipping > 0
          ? itemShipping
          : shippingConfig.defaultShippingCharge;

  return (
    <CartContext.Provider
      value={{
        cartItems,
        savedForLater,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
        saveForLater,
        moveToCart,
        removeFromSaved,
        cartTotal,
        cartCount,
        cartShipping,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

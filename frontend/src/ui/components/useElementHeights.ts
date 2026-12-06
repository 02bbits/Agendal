import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Measures elements by key and keeps their heights current as they resize, e.g. a toast whose text
 * wraps. `measure(key)` gives the ref callback for one element; heights of unmounted keys are dropped.
 */
export function useElementHeights<K extends string | number>() {
  const [heights, setHeights] = useState<ReadonlyMap<K, number>>(new Map());
  const observers = useRef(new Map<K, ResizeObserver>());
  const refs = useRef(new Map<K, (el: HTMLElement | null) => void>());

  const record = useCallback((key: K, height: number) => {
    setHeights((current) =>
      current.get(key) === height ? current : new Map(current).set(key, height),
    );
  }, []);

  const measure = useCallback(
    (key: K) => {
      let ref = refs.current.get(key);
      if (ref) return ref;
      ref = (el: HTMLElement | null) => {
        observers.current.get(key)?.disconnect();
        observers.current.delete(key);
        if (!el) {
          // The ref itself stays cached: a new one each render would detach and attach forever
          setHeights((current) => {
            if (!current.has(key)) return current;
            const next = new Map(current);
            next.delete(key);
            return next;
          });
          return;
        }
        record(key, el.offsetHeight);
        if (typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(() => record(key, el.offsetHeight));
        observer.observe(el);
        observers.current.set(key, observer);
      };
      refs.current.set(key, ref);
      return ref;
    },
    [record],
  );

  useEffect(() => {
    const all = observers.current;
    return () => all.forEach((observer) => observer.disconnect());
  }, []);

  return { heights, measure };
}

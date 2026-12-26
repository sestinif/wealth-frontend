import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon';
import NavIcon from './NavIcon';
import { PAGES } from './Sidebar';
import { openQuickBuy } from './openQuickBuy';

const pick = (path) => PAGES.find(p => p.path === path);
const LEFT = ['/dashboard', '/diary'].map(pick);
const RIGHT = ['/reports', '/charts'].map(pick);

// Phone only: the four pages opened most, one tap under the thumb, with Quick Buy in the middle.
// It has its own strip, so it never sits on top of a figure or a button.
export default function TabBar() {
  const { pathname } = useLocation();
  const tab = ({ path, label, icon }) => (
    <Link key={path} to={path} className={`tabbar__tab ${pathname === path ? 'is-active' : ''}`} aria-current={pathname === path ? 'page' : undefined}>
      <NavIcon name={icon} size={22} /><span>{label}</span>
    </Link>
  );
  return (
    <nav className="tabbar" aria-label="Main pages">
      {LEFT.map(tab)}
      <button type="button" className="tabbar__buy" onClick={openQuickBuy} aria-label="Quick Buy"><span><Icon name="plus" size={22} /></span></button>
      {RIGHT.map(tab)}
    </nav>
  );
}

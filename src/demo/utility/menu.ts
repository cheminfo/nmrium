import { MenuItem, SubMenu } from 'rc-menu';
import { cloneElement, createElement } from 'react';

type RouteClickHandler = (route: any) => void;

function buildMenu(array: any[], onRouteClick: RouteClickHandler) {
  const menu: any[] = [];
  for (const item of array) {
    if (item.children && Array.isArray(item.children)) {
      menu.push(getMenu(item.groupName, [item], [], onRouteClick));
    } else {
      menu.push(createMenuItem(item.title, item, onRouteClick));
    }
  }
  return menu;
}

function createMenuItem(
  key: string,
  route: any,
  onRouteClick: RouteClickHandler,
) {
  return createElement(
    MenuItem,
    { key, title: route.title, onClick: () => onRouteClick(route) },
    route.title,
  );
}

function getMenu(
  key: any,
  array: any[],
  nodes: any[],
  onRouteClick: RouteClickHandler,
  parentIndex = 0,
) {
  const _nodes = nodes;
  const children: any[] = [];

  if (parentIndex !== -1 && _nodes[parentIndex]) {
    _nodes[parentIndex] = cloneElement(_nodes[parentIndex], {}, children);
  }

  // eslint-disable-next-line @typescript-eslint/no-for-in-array
  for (const index in array) {
    if (array[index].children && Array.isArray(array[index].children)) {
      const node = createElement(SubMenu, {
        key: index + key,
        title: array[index].groupName,
      });
      _nodes.push(node);
      // eslint-disable-next-line unicorn/no-useless-recursion
      return getMenu(index + key, array[index].children, _nodes, onRouteClick);
    } else {
      children.push(createMenuItem(index + key, array[index], onRouteClick));
    }
  }
  return _nodes;
}

function mapTreeToFlatArray(array: any[] = []) {
  const routes: any[] = [];
  for (const item of array) {
    if (item.children && Array.isArray(item.children)) {
      routes.push(...getFlatArray([item], []));
    } else {
      routes.push(item);
    }
  }
  return routes;
}

function getFlatArray(inputArray: any[] = [], children: any[] = []) {
  const _children = children;

  for (const item of inputArray) {
    if (item.children && Array.isArray(item.children)) {
      // eslint-disable-next-line unicorn/no-useless-recursion
      return getFlatArray(item.children, _children);
    } else {
      children.push(item);
    }
  }
  return _children;
}

function getKey(filePath = '') {
  const match = new RegExp(/^(?<path>.*)\/(?<file>[^/]*)$/g).exec(filePath);
  let parentFolderName = '';
  if (match) {
    const parentPath = match[1].split('/');
    parentFolderName =
      parentPath.length > 2
        ? (parentPath.at(-2) as string) + (parentPath.at(-1) as string)
        : (parentPath.at(-1) as string);
  }
  return parentFolderName + filePath.replaceAll(/[\s./]/g, '');
}

export { buildMenu, getKey, mapTreeToFlatArray };

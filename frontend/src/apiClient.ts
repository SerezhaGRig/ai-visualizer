/**
 * API Client — Single point of configuration
 * 
 * This is where you choose which adapter powers the app.
 * To switch from mock to a real backend:
 * 
 *   1. Uncomment the RestApiAdapter import
 *   2. Replace the MockApiAdapter instantiation
 *   3. Done — all components consume `api` from this file
 * 
 * import { RestApiAdapter } from './adapters/RestApiAdapter';
 * export const api = new RestApiAdapter('https://your-api.com/api');
 */

import { MockApiAdapter } from './adapters/MockApiAdapter';
import type { IProductApiAdapter } from './api';

export const api: IProductApiAdapter = new MockApiAdapter();

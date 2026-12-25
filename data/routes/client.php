<?php

use Illuminate\Support\Facades\Route;
use Pterodactyl\BlueprintFramework\Extensions\dashboardserverorganizer\ServerOrganizerController;

require_once __DIR__ . '/../private/controllers/ServerOrganizerController.php';

Route::prefix('/layout')->group(function () {
    Route::get('/', [ServerOrganizerController::class, 'index']);
    Route::post('/groups', [ServerOrganizerController::class, 'storeGroup']);
    Route::put('/groups/{id}', [ServerOrganizerController::class, 'updateGroup'])->whereNumber('id');
    Route::post('/groups/{id}/move', [ServerOrganizerController::class, 'moveGroup'])->whereNumber('id');
    Route::post('/groups/{id}/servers', [ServerOrganizerController::class, 'syncGroupServers'])->whereNumber('id');
    Route::delete('/groups/{id}', [ServerOrganizerController::class, 'destroyGroup'])->whereNumber('id');
    Route::delete('/servers/{uuid}', [ServerOrganizerController::class, 'unassignServer']);
});

Route::get('/admin/stats', [ServerOrganizerController::class, 'adminStats']);